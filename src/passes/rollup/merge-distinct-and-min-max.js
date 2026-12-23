import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, free, subst } from '../decorrelate.js';
import { clone } from '../clone.js';
import { hasExists, hasExtraExpr, deepRefs, isOneSideKey } from './helpers.js';

function matchBinaryScanJoin(r, model) {
  if (r.k !== 'join' || (r.kind !== 'left' && r.kind !== 'inner') || r.left.k !== 'scan' || r.right.k !== 'scan') return null;
  if (r.on?.k !== 'pop' || r.on.op !== 'eq') return null;
  const [a, b] = r.on.a;
  if (a.k !== 'ref' || b.k !== 'ref') return null;
  const rightSet = new Set(r.right.cols);
  const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
  const fkRef = dimRef === a ? b : a;
  if (!dimRef || rightSet.has(fkRef.col) || !fkRef.col.lineage || !dimRef.col.lineage) return null;
  if (!isOneSideKey(dimRef.col.lineage, model)) return null;
  return { kind: r.kind, left: r.left, right: r.right, fkCol: fkRef.col, dimCol: dimRef.col };
}

export function mergeDistinctAndMinMax(root, model) {
  if (!model) return root;
  const dists = [];
  const minmaxes = [];

  const scanExpr = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { visit(x.rel); return; }
    if (x.k === 'case') { x.w.forEach(([c, v]) => { scanExpr(c); scanExpr(v); }); scanExpr(x.e); return; }
    if (Array.isArray(x.a)) x.a.forEach(scanExpr);
  };
  const visit = r => {
    if (!r || typeof r !== 'object') return;
    if (r.k === 'distinct' && r.src.k === 'project' && !free(r).size
      && r.src.items.length >= 2 && r.src.items.every(i => i.expr.k === 'ref' && i.expr.col.lineage)) {
      const bj = matchBinaryScanJoin(r.src.src, model);
      if (bj && bj.kind === 'left') {
        dists.push({ node: r, bj, items: r.src.items });
      }
    }
    if (r.k === 'aggregate' && !free(r).size && r.keys.length >= 1 && r.aggs.length === 1
      && (r.aggs[0].fn === 'min' || r.aggs[0].fn === 'max') && !hasExtraExpr(r.aggs[0])
      && r.aggs[0].arg && r.aggs[0].arg.nn === true
      && r.keys.every(k => k.expr.k === 'ref' && k.expr.col.lineage)) {
      const bj = matchBinaryScanJoin(r.src, model);
      if (bj) {
        const argRefs = [...deepRefs(r.aggs[0].arg)];
        if (argRefs.length && argRefs.every(c => c.lineage) && !hasExists(r.aggs[0].arg)) {
          minmaxes.push({ node: r, bj, agg: r.aggs[0] });
        }
      }
    }
    scalarsOf(r).forEach(scanExpr);
    kids(r).forEach(visit);
  };
  for (const d of root.defs ?? []) visit(d.rel);
  visit(root.src);

  if (!dists.length || !minmaxes.length) return root;

  const replacements = new Map();
  for (const mm of minmaxes) {
    if (replacements.has(mm.node)) continue;
    const mmKeyLins = mm.node.keys.map(k => k.expr.col.lineage);
    const matchD = dists.find(d => {
      if (replacements.has(d.node)) return false;
      if (d.bj.left.table !== mm.bj.left.table || d.bj.right.table !== mm.bj.right.table) return false;
      if (d.bj.fkCol.lineage !== mm.bj.fkCol.lineage || d.bj.dimCol.lineage !== mm.bj.dimCol.lineage) return false;
      const dLins = new Set(d.items.map(i => i.expr.col.lineage));
      return mmKeyLins.every(l => dLins.has(l));
    });
    if (!matchD) continue;

    // Build ONE closed combined grouping over `L_union ⟕ D_union`:
    //   γ_{K_D; MIN/MAX(CASE WHEN dimKey IS NOT NULL THEN arg END)} (L_union ⟕ D_union)
    // For INNER JOIN mm: filtering `agg_col IS NOT NULL` (valid because `arg.nn === true`) keeps
    // only keys with at least one matched inner-join row.
    const leftLins = new Map();
    const rightLins = new Map();
    const addCols = (scan, target) => {
      for (const c of scan.cols) if (c.lineage && !target.has(c.lineage)) target.set(c.lineage, c.lineage);
    };
    addCols(matchD.bj.left, leftLins);
    addCols(mm.bj.left, leftLins);
    addCols(matchD.bj.right, rightLins);
    addCols(mm.bj.right, rightLins);

    const newLeftCols = [...leftLins.values()].map(l => P.newCol(l.name, l.type, { lineage: l, table: matchD.bj.left.table }));
    const newRightCols = [...rightLins.values()].map(l => P.newCol(l.name, l.type, { lineage: l, table: matchD.bj.right.table }));
    const leftScan = { k: 'scan', table: matchD.bj.left.table, cols: newLeftCols };
    const rightScan = { k: 'scan', table: matchD.bj.right.table, cols: newRightCols };
    const byLin = new Map([...newLeftCols, ...newRightCols].map(c => [c.lineage, c]));

    const joinRel = P.join('left', leftScan, rightScan, P.eq(P.ref(byLin.get(matchD.bj.fkCol.lineage)), P.ref(byLin.get(matchD.bj.dimCol.lineage))));
    const combKeys = matchD.items.map(it => {
      const srcCol = byLin.get(it.expr.col.lineage);
      return { col: P.newCol(it.col.name, it.col.t, { lineage: it.col.lineage, table: it.col.table, nn: it.col.nn }), expr: P.ref(srcCol) };
    });
    const mmArgMap = new Map();
    for (const c of [...mm.bj.left.cols, ...mm.bj.right.cols]) if (c.lineage && byLin.has(c.lineage)) mmArgMap.set(c, byLin.get(c.lineage));
    const remappedArg = subst(mm.agg.arg, mmArgMap);
    const aggArg = mm.bj.kind === 'inner'
      ? { k: 'case', w: [[P.notNull(P.ref(byLin.get(matchD.bj.dimCol.lineage))), remappedArg]], e: { k: 'lit', v: null, t: remappedArg.t }, t: remappedArg.t }
      : remappedArg;
    const combAggCol = P.newCol(mm.agg.col.name, mm.agg.col.t, { nn: false });
    const combined = {
      k: 'aggregate',
      src: joinRel,
      keys: combKeys,
      aggs: [{ col: combAggCol, fn: mm.agg.fn, arg: aggArg, extra: mm.agg.extra }],
      cols: [...combKeys.map(k => k.col), combAggCol],
    };

    // Replace d_node with π_{K_D}(combined) — already distinct on K_D!
    const dCopy = clone(combined);
    replacements.set(matchD.node, P.projectAs(dCopy.rel, matchD.items.map((it, i) => ({ col: it.col, expr: P.ref(dCopy.map.get(combKeys[i].col)) }))));

    // Replace m_node with γ_{keysM; MIN/MAX(combAggCol)}(σ_{combAggCol IS NOT NULL}(combined))
    const mCopy = clone(combined);
    const mAggCol = mCopy.map.get(combAggCol);
    const mSrc = mm.bj.kind === 'inner' ? P.select(mCopy.rel, P.notNull(P.ref(mAggCol))) : mCopy.rel;
    const dLinPos = new Map(matchD.items.map((it, i) => [it.expr.col.lineage, i]));
    const mKeys = mm.node.keys.map(k => {
      const pos = dLinPos.get(k.expr.col.lineage);
      return { col: k.col, expr: P.ref(mCopy.map.get(combKeys[pos].col)) };
    });
    const mAggs = [{ ...mm.agg, arg: P.ref(mAggCol) }];
    replacements.set(mm.node, { k: 'aggregate', src: mSrc, keys: mKeys, aggs: mAggs, cols: [...mKeys.map(k => k.col), mm.agg.col] });
  }

  if (!replacements.size) return root;
  const swapScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: swap(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [swapScalar(c), swapScalar(v)]), e: swapScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(swapScalar) };
    return x;
  };
  const swap = r => (replacements.has(r) ? replacements.get(r) : mapScalars(mapKids(r, swap), swapScalar));
  for (const d of root.defs ?? []) d.rel = swap(d.rel);
  return { ...root, src: swap(root.src) };
}

// --- 2. Coalesce filtered DISTINCT(key) scans over the same base join ----------------------

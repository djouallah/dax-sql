import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, conjuncts, free } from '../decorrelate.js';
import { canon } from '../fuse.js';
import { clone } from '../clone.js';
import { hasWork, isOneSideKey } from './helpers.js';

// Match a closed δ Distinct (π [k] (R with a single literal equality `filterCol = lit`)).
// Recognizes both `join('inner', L, R2, eqOn ∧ filterCol = lit)` and `select(R, filterCol = lit)`.
function matchFilteredDistinct(r, model) {
  if (r.k !== 'distinct' || r.src.k !== 'project' || r.src.items.length !== 1) return null;
  if (free(r).size) return null;
  const item = r.src.items[0];
  if (item.expr.k !== 'ref') return null;
  const keyCol = item.expr.col;
  const src = r.src.src;

  let base = null, filterCol = null, lit = null;
  if (src.k === 'join' && src.kind === 'inner' && src.on && (src.right.k === 'scan' || (src.right.k === 'select' && src.right.src.k === 'scan'))) {
    const dimScan = src.right.k === 'select' ? src.right.src : src.right;
    const rightSet = new Set(dimScan.cols);
    const allConds = [...conjuncts(src.on), ...(src.right.k === 'select' ? conjuncts(src.right.pred) : [])];
    const joinEqs = [], litEqs = [], notNulls = [], rest = [];
    for (const c of allConds) {
      if (c.k === 'pop' && c.op === 'notnull' && c.a[0]?.k === 'ref' && rightSet.has(c.a[0].col)) { notNulls.push(c.a[0].col); continue; }
      if (c.k === 'pop' && c.op === 'eq') {
        const [a, b] = c.a;
        if (a.k === 'ref' && rightSet.has(a.col) && b.k === 'lit' && b.v !== null) { litEqs.push({ col: a.col, lit: b }); continue; }
        if (b.k === 'ref' && rightSet.has(b.col) && a.k === 'lit' && a.v !== null) { litEqs.push({ col: b.col, lit: a }); continue; }
        if (a.k === 'ref' && b.k === 'ref' && (rightSet.has(a.col) !== rightSet.has(b.col))) { joinEqs.push(c); continue; }
      }
      rest.push(c);
    }
    if (litEqs.length === 1 && joinEqs.length === 1 && !rest.length) {
      const [a, b] = joinEqs[0].a;
      const dimRef = rightSet.has(a.col) ? a : b;
      if (notNulls.every(col => col === dimRef.col) && isOneSideKey(dimRef.col.lineage, model)) {
        // Equivalent to LEFT JOIN + WHERE filterCol = lit (since non-null lit rejects NULLs).
        base = P.join('left', src.left, dimScan, joinEqs[0]);
        filterCol = litEqs[0].col;
        lit = litEqs[0].lit;
      }
    }
  } else if (src.k === 'select') {
    const cs = conjuncts(src.pred);
    if (cs.length === 1 && cs[0].k === 'pop' && cs[0].op === 'eq') {
      const [a, b] = cs[0].a;
      if (a.k === 'ref' && b.k === 'lit' && b.v !== null) { base = src.src; filterCol = a.col; lit = b; }
      else if (b.k === 'ref' && a.k === 'lit' && a.v !== null) { base = src.src; filterCol = b.col; lit = a; }
    }
  }
  if (!base || !filterCol || !lit || !hasWork(base)) return null;
  const cbase = canon(base, true);
  const keyIdx = cbase.cols.indexOf(keyCol);
  const fIdx = cbase.cols.indexOf(filterCol);
  if (keyIdx < 0 || fIdx < 0) return null;
  return { node: r, base, cbase, keyCol, keyIdx, filterCol, fIdx, lit, outCol: item.col, sig: `${cbase.key}|${keyIdx}|${fIdx}` };
}

// Match an unfiltered closed δ Distinct (π [c1, c2] (base)).
function matchUnfilteredPairDistinct(r) {
  if (r.k !== 'distinct' || r.src.k !== 'project' || r.src.items.length !== 2 || free(r).size) return null;
  const [i0, i1] = r.src.items;
  if (i0.expr.k !== 'ref' || i1.expr.k !== 'ref') return null;
  const base = r.src.src;
  if (!hasWork(base)) return null;
  const cbase = canon(base, true);
  const idx0 = cbase.cols.indexOf(i0.expr.col);
  const idx1 = cbase.cols.indexOf(i1.expr.col);
  if (idx0 < 0 || idx1 < 0) return null;
  return { node: r, cbase, idx0, idx1, out0: i0.col, out1: i1.col };
}

export function coalesceFilteredDistincts(root, model) {
  const filtered = [];
  const unfilteredBySig = new Map(); // `${baseKey}|${keyIdx}|${fIdx}` -> { node, keyOutPos, fOutPos }

  const scanExpr = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { visit(x.rel); return; }
    if (x.k === 'case') { x.w.forEach(([c, v]) => { scanExpr(c); scanExpr(v); }); scanExpr(x.e); return; }
    if (Array.isArray(x.a)) x.a.forEach(scanExpr);
  };
  const visit = r => {
    if (!r || typeof r !== 'object') return;
    const u = matchUnfilteredPairDistinct(r);
    if (u) {
      unfilteredBySig.set(`${u.cbase.key}|${u.idx0}|${u.idx1}`, { node: r, keyOutPos: 0, fOutPos: 1 });
      unfilteredBySig.set(`${u.cbase.key}|${u.idx1}|${u.idx0}`, { node: r, keyOutPos: 1, fOutPos: 0 });
    }
    const f = matchFilteredDistinct(r, model);
    if (f) filtered.push(f);
    scalarsOf(r).forEach(scanExpr);
    kids(r).forEach(visit);
  };
  for (const d of root.defs ?? []) visit(d.rel);
  visit(root.src);

  if (!filtered.length) return root;

  const groups = new Map();
  for (const f of filtered) {
    const list = groups.get(f.sig) ?? [];
    list.push(f);
    groups.set(f.sig, list);
  }

  const replacements = new Map();
  for (const [sig, list] of groups) {
    const existing = unfilteredBySig.get(sig);
    if (existing) {
      for (const f of list) {
        const copy = clone(existing.node).rel;
        const kcol = copy.cols[existing.keyOutPos];
        const fcol = copy.cols[existing.fOutPos];
        replacements.set(f.node, P.projectAs(P.select(copy, P.eq(P.ref(fcol), f.lit)), [{ col: f.outCol, expr: P.ref(kcol) }]));
      }
      continue;
    }
    if (list.length < 2) continue;
    // Collect distinct literals across the group.
    const litMap = new Map();
    for (const f of list) {
      const lk = `${f.lit.t}:${JSON.stringify(f.lit.v)}`;
      if (!litMap.has(lk)) litMap.set(lk, f.lit);
    }
    const lits = [...litMap.values()];
    if (lits.length < 2) continue;
    // Build one closed shared template: δ Distinct(key, filterCol) over σ_{filterCol IN lits}(base).
    const rep = list[0];
    const baseCopy = clone(rep.base);
    const kcol = baseCopy.map.get(rep.keyCol);
    const fcol = baseCopy.map.get(rep.filterCol);
    const inPred = { k: 'pop', op: 'in', a: [P.ref(fcol), ...lits], t: 'bool', nn: true };
    const kc = P.newCol(kcol.name, kcol.t, { lineage: kcol.lineage, table: kcol.table, nn: kcol.nn });
    const fc = P.newCol(fcol.name, fcol.t, { lineage: fcol.lineage, table: fcol.table, nn: fcol.nn });
    const template = P.distinct(P.projectAs(P.select(baseCopy.rel, inPred), [{ col: kc, expr: P.ref(kcol) }, { col: fc, expr: P.ref(fcol) }]));
    for (const f of list) {
      const copy = clone(template).rel;
      replacements.set(f.node, P.projectAs(P.select(copy, P.eq(P.ref(copy.cols[1]), f.lit)), [{ col: f.outCol, expr: P.ref(copy.cols[0]) }]));
    }
  }
  if (!replacements.size) return root;

  const swapScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: swap(x.rel) };
    if (x.k === 'pop' || x.k === 'op' || x.k === 'fn') return { ...x, a: x.a.map(swapScalar) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [swapScalar(c), swapScalar(v)]), e: swapScalar(x.e) };
    return x;
  };
  const swap = r => {
    if (replacements.has(r)) return replacements.get(r);
    return mapScalars(mapKids(r, swap), swapScalar);
  };
  for (const d of root.defs ?? []) d.rel = swap(d.rel);
  return { ...root, src: swap(root.src) };
}

// --- 3. Roll up coarser groupings / COUNT(DISTINCT) / pre-aggregated FK sums ---------------

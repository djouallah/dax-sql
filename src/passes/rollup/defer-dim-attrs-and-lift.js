import * as P from '../../plan.js';
import { mapKids, mapScalars, subst } from '../decorrelate.js';
import { deepRefs, isOneSideKey, extractJoinChain, matchFdStep, aggRefs, innerJoinKeyCols } from './helpers.js';

// Defer functionally-dependent dimension attributes (`GROUP BY d.pk, d.attr` over `rawScan ⟕ D`)
// to a post-aggregate 1-to-1 `LEFT JOIN D` and lift that 1-to-1 lookup above pass-through
// projects, filters, windows (TOPN RANK() <= N), and limits that don't read `D`.
export function deferDimAttrsAndLift(root, model) {
  if (!model) return root;
  const joinCols = innerJoinKeyCols(root);
  const walkScalar = (fn, x) => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: fn(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(fn, c), walkScalar(fn, v)]), e: walkScalar(fn, x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(y => walkScalar(fn, y)) };
    return x;
  };

  // Defer `d.attr` out of `aggregate` over `rawScan ⟕ ... ⟕ D` when `d.pk` is already a grouping key.
  const tryDeferDimAttr = r => {
    if (r.k !== 'aggregate' || r.sets || r.keys.length < 2) return null;
    const { base, steps } = extractJoinChain(r.src);
    if (!steps.length) return null;
    if (base.k !== 'scan' && !(base.k === 'select' && base.src.k === 'scan')) return null;
    let joinFedSteps = 0;
    for (const s of steps) {
      if (s.kind !== 'left') continue;
      const rs = new Set(s.right.cols);
      if (r.keys.some(k => joinCols.has(k.col) && [...deepRefs(k.expr)].some(c => rs.has(c)))) joinFedSteps++;
    }
    let leftCols = new Set(base.cols);
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const fd = matchFdStep(step, leftCols, model);
      if (fd) {
        const { dimCol, rightSet } = fd;
        const dimKey = r.keys.find(k => k.expr.k === 'ref' && k.expr.col === dimCol);
        const readsOtherD = x => [...deepRefs(x)].some(c => rightSet.has(c) && c !== dimCol);
        const usedByLaterJoin = steps.slice(i + 1).some(s => s.on && readsOtherD(s.on));
        const usedByAgg = r.aggs.some(a => [...aggRefs(a)].some(c => rightSet.has(c) && c !== dimCol));
        const deferredKeys = dimKey ? r.keys.filter(k => k !== dimKey && readsOtherD(k.expr)) : [];
        if (dimKey && deferredKeys.length && !usedByLaterJoin && !usedByAgg && !(joinFedSteps >= 3 && deferredKeys.some(k => joinCols.has(k.col)))) {
          const keptKeys = r.keys.filter(k => !deferredKeys.includes(k));
          const directKept = new Map();
          for (const k of keptKeys) if (k.expr.k === 'ref') directKept.set(k.expr.col, k);
          const allMapped = deferredKeys.every(k => [...deepRefs(k.expr)].every(c => rightSet.has(c) || directKept.has(c)));
          if (allMapped) {
            const freshMap = new Map();
            const innerKeys = keptKeys.map(k => {
              const fc = P.newCol(k.col.name, k.col.t, { lineage: k.col.lineage, table: k.col.table, nn: k.col.nn });
              if (joinCols.has(k.col)) joinCols.add(fc);
              freshMap.set(k.col, fc);
              if (k.expr.k === 'ref') freshMap.set(k.expr.col, fc);
              return { col: fc, expr: k.expr };
            });
            const innerAggs = r.aggs.map(a => {
              const fc = P.newCol(a.col.name, a.col.t, { nn: a.col.nn });
              freshMap.set(a.col, fc);
              return { ...a, col: fc };
            });
            let innerAgg = { k: 'aggregate', src: r.src, keys: innerKeys, aggs: innerAggs, cols: [...innerKeys.map(k => k.col), ...innerAggs.map(a => a.col)] };
            innerAgg = tryDeferDimAttr(innerAgg) ?? innerAgg;
            const d2 = P.scan(step.right.table);
            const d2Map = new Map(freshMap);
            let dim2Col = null;
            for (const c of step.right.cols) {
              const m = d2.cols.find(x => x.lineage === c.lineage);
              if (!m) return null;
              d2Map.set(c, m);
              if (c === dimCol) dim2Col = m;
            }
            if (!dim2Col) return null;
            const joined = P.join('left', innerAgg, d2, P.eq(P.ref(freshMap.get(dimKey.col)), P.ref(dim2Col)));
            const deferredSet = new Set(deferredKeys);
            const outItems = [
              ...r.keys.map(k => ({ col: k.col, expr: deferredSet.has(k) ? subst(k.expr, d2Map) : P.ref(freshMap.get(k.col)) })),
              ...r.aggs.map(a => ({ col: a.col, expr: P.ref(freshMap.get(a.col)) })),
            ];
            return P.projectAs(joined, outItems);
          }
        }
      }
      for (const c of step.right.cols) leftCols.add(c);
    }
    return null;
  };

  // Lift a 1-to-1 row-preserving `LEFT JOIN scan(D) ON key = d.pk` past unary select / window /
  // limit (and intermediate pass-through projects) when they don't read `D`.
  const tryLiftOneToOne = r => {
    if (r.k !== 'select' && r.k !== 'window' && r.k !== 'limit') return null;
    // Peel pass-through projects above the 1-to-1 LEFT JOIN.
    const projs = [];
    let cur = r.src;
    while (cur.k === 'project') { projs.push(cur); cur = cur.src; }
    if (cur.k !== 'join' || cur.kind !== 'left' || cur.right.k !== 'scan' || cur.on?.k !== 'pop' || cur.on.op !== 'eq') return null;
    const [a, b] = cur.on.a;
    if (a.k !== 'ref' || b.k !== 'ref') return null;
    const dSet = new Set(cur.right.cols);
    const dimRef = dSet.has(a.col) ? a : dSet.has(b.col) ? b : null;
    const fkRef = dimRef === a ? b : a;
    if (!dimRef || dSet.has(fkRef.col) || !isOneSideKey(dimRef.col.lineage, model)) return null;

    // Track which columns depend on D and where fkRef.col is exposed through the project chain.
    let dDeps = new Set(cur.right.cols);
    let fkAt = fkRef.col;
    const projInfo = [];
    for (let i = projs.length - 1; i >= 0; i--) {
      const p = projs[i];
      const dItems = [], nonDItems = [];
      let nextFk = null;
      for (const it of p.items) {
        const refs = deepRefs(it.expr);
        const readsD = [...refs].some(c => dDeps.has(c));
        if (readsD) dItems.push(it);
        else {
          nonDItems.push(it);
          if (it.expr.k === 'ref' && it.expr.col === fkAt) nextFk = it.col;
        }
      }
      if (!dItems.length) return null;
      // Ensure every non-D ref inside a D-dependent item is kept by a non-D item, or thread it.
      const nextDeps = new Set(dItems.map(it => it.col));
      // Only lift when D-dependent items are purely pass-through / functions of D (no hidden non-D refs dropped).
      const keptNonD = new Set(nonDItems.map(it => it.col));
      for (const it of dItems) {
        for (const c of deepRefs(it.expr)) {
          if (!dDeps.has(c) && !nonDItems.some(x => x.expr.k === 'ref' && x.expr.col === c)) return null;
        }
      }
      projInfo.push({ p, dItems, nonDItems, fkIn: fkAt, fkOut: nextFk, keptNonD });
      if (!nextFk) return null; // fk must survive through the project chain
      dDeps = nextDeps;
      fkAt = nextFk;
    }

    // Verify `r` itself does not reference any column in `dDeps`.
    const rRefs = new Set();
    if (r.k === 'select') deepRefs(r.pred, rRefs);
    else if (r.k === 'window') {
      for (const p of r.part) deepRefs(p, rRefs);
      for (const f of r.fns) {
        for (const x of f.a ?? []) deepRefs(x, rRefs);
        for (const o of f.order) deepRefs(o.expr, rRefs);
      }
    }
    if ([...rRefs].some(c => dDeps.has(c))) return null;

    // Rebuild inner chain WITHOUT `cur.right`, apply `r`, then attach `LEFT JOIN cur.right` and
    // restore the deferred D-dependent output columns in the exact original column order.
    let inner = cur.left;
    const origToInner = new Map();
    for (const c of cur.left.cols) origToInner.set(c, c);
    for (const info of projInfo) {
      inner = P.projectAs(inner, info.nonDItems);
      for (const it of info.nonDItems) {
        if (it.expr.k === 'ref') origToInner.set(it.expr.col, it.col);
      }
    }
    const innerR = { ...r, src: inner, cols: r.k === 'window' ? [...inner.cols, ...r.fns.map(f => f.col)] : inner.cols };
    const joined = P.join('left', innerR, cur.right, P.eq(P.ref(fkAt), P.ref(dimRef.col)));
    // Reconstruct the exact `dItems` expressions in terms of `cur.right` + `innerR` columns.
    const exprMap = new Map();
    for (const c of cur.right.cols) exprMap.set(c, P.ref(c));
    for (const c of innerR.cols) exprMap.set(c, P.ref(c));
    // Map each level's D-dependent column to its resolved expression over `(innerR ⟕ cur.right)`.
    const substExpr = (x, m) => {
      if (!x || typeof x !== 'object') return x;
      if (x.k === 'ref') return m.get(x.col) ?? x;
      if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [substExpr(c, m), substExpr(v, m)]), e: substExpr(x.e, m) };
      if (Array.isArray(x.a)) return { ...x, a: x.a.map(y => substExpr(y, m)) };
      return x;
    };
    let curMap = new Map(exprMap);
    for (const info of projInfo) {
      const nextMap = new Map(curMap);
      for (const it of info.nonDItems) {
        if (it.expr.k === 'ref') nextMap.set(it.expr.col, P.ref(it.col));
        nextMap.set(it.col, P.ref(it.col));
      }
      for (const it of info.dItems) nextMap.set(it.col, substExpr(it.expr, curMap));
      curMap = nextMap;
    }
    const outItems = r.cols.map(c => ({ col: c, expr: dDeps.has(c) ? curMap.get(c) : P.ref(c) }));
    return P.projectAs(joined, outItems);
  };

  const R1 = r => {
    r = mapKids(r, R1);
    r = mapScalars(r, x => walkScalar(R1, x));
    return tryDeferDimAttr(r) ?? r;
  };
  const R2 = r => {
    r = mapKids(r, R2);
    r = mapScalars(r, x => walkScalar(R2, x));
    for (;;) {
      const lifted = tryLiftOneToOne(r);
      if (!lifted) return r;
      r = lifted;
    }
  };
  for (const d of root.defs ?? []) d.rel = R2(R1(d.rel));
  return { ...root, src: R2(R1(root.src)) };
}

// --- 1c. Merge closed DISTINCT(K) + closed GROUP BY K' ⊆ K; MIN/MAX(expr) over same base ---

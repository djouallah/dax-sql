import * as P from '../../plan.js';
import { mapKids, mapScalars, conjuncts, subst } from '../decorrelate.js';
import { canon } from '../fuse.js';
import { uniqueOnCols } from './helpers.js';

// --- 5e. Collapse self-window join: `L ⟕_{K} γ_{K; MAX(w)}(window(L'))` -> `window(L)` (37, 38) ---
export function collapseSelfWindow(root) {
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  // Unwrap `γ_{K; MAX(w)}(π?(window(src)))`.
  const unwrapWindow = node => {
    let cur = node, colMap = new Map(node.cols.map(c => [c, c]));
    while (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
      const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
      for (const [k, v] of colMap) if (m.has(v)) colMap.set(k, m.get(v));
      cur = cur.src;
    }
    return cur.k === 'window' ? { win: cur, colMap } : null;
  };
  const inlineWindow = (L, win, wFn, lKeyCols, winKeyCols, outCol) => {
    if (!uniqueOnCols(L, lKeyCols)) return null;
    const cL = canon(L, true), cW = canon(win.src, true);
    if (cL.key !== cW.key) return null;
    const wToL = new Map(cW.cols.map((c, i) => [c, cL.cols[i]]));
    // Verify each equated window key maps back to the exact matching column of L.
    for (let i = 0; i < lKeyCols.length; i++) {
      if (wToL.get(winKeyCols[i]) !== lKeyCols[i]) return null;
    }
    const newFn = {
      ...wFn,
      col: outCol,
      ...(wFn.a ? { a: wFn.a.map(x => subst(x, wToL)) } : {}),
      order: wFn.order.map(o => ({ ...o, expr: subst(o.expr, wToL) })),
    };
    return {
      k: 'window',
      src: L,
      part: win.part.map(p => subst(p, wToL)),
      fns: [newFn],
      cols: [...L.cols, outCol],
    };
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);

    // `L ⟕_{lKeys ≡ aggKeys} γ_{aggKeys; MAX(w) → out} (π?(window(L')))`
    if (r.k === 'join' && r.kind === 'left' && r.on && r.right.k === 'aggregate' && r.right.keys.length
      && r.right.aggs.length === 1 && r.right.aggs[0].fn === 'max' && r.right.aggs[0].arg?.k === 'ref'
      && r.right.keys.every(k => k.expr.k === 'ref')) {
      const agg = r.right;
      const uw = unwrapWindow(agg.src);
      if (uw) {
        const wCol = uw.colMap.get(agg.aggs[0].arg.col);
        const wFn = uw.win.fns.find(f => f.col === wCol);
        if (wFn) {
          const lSet = new Set(r.left.cols), keyToSrc = new Map(agg.keys.map(k => [k.col, k.expr.col]));
          const cs = conjuncts(r.on);
          const lKeys = [], wKeys = [], aggKeyToL = new Map();
          let ok = cs.length === agg.keys.length;
          for (const c of cs) {
            if (!ok || c.k !== 'pop' || c.op !== 'key' || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') { ok = false; break; }
            const [a, b] = c.a;
            const [lc, ak] = lSet.has(a.col) && keyToSrc.has(b.col) ? [a.col, b.col]
              : lSet.has(b.col) && keyToSrc.has(a.col) ? [b.col, a.col] : [null, null];
            if (!lc) { ok = false; break; }
            const mappedWc = uw.colMap.get(keyToSrc.get(ak));
            if (!mappedWc || !uw.win.src.cols.includes(mappedWc)) { ok = false; break; }
            lKeys.push(lc);
            wKeys.push(mappedWc);
            aggKeyToL.set(ak, lc);
          }
          if (ok && aggKeyToL.size === agg.keys.length) {
            const outCol = agg.aggs[0].col;
            const fused = inlineWindow(r.left, uw.win, wFn, lKeys, wKeys, outCol);
            if (fused) {
              // Expose all original join columns (`r.left.cols` + `agg.keys` aliased to `lKeys` + `outCol`).
              return P.projectAs(fused, [
                ...r.left.cols.map(c => ({ col: c, expr: P.ref(c) })),
                ...agg.keys.map(k => ({ col: k.col, expr: P.ref(aggKeyToL.get(k.col)) })),
                { col: outCol, expr: P.ref(outCol) },
              ]);
            }
          }
        }
      }
    }

    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

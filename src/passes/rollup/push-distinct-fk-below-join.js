import * as P from '../../plan.js';
import { mapKids, mapScalars, subst } from '../decorrelate.js';
import { hasExists, hasExtraExpr, deepRefs, extractJoinChain, matchFdStep, isNullFlagExpr } from './helpers.js';

// Push `SELECT DISTINCT fk FROM base` below a many-to-one LEFT JOIN chain when the aggregate
// only computes `COUNT(DISTINCT fk)` (+ optional `MAX(isNull(fk))`) and reads no other column of
// `base`: every distinct `fk` matches at most one dimension row, so `COUNT(DISTINCT fk)` over 10M
// joined rows becomes plain `COUNT(fk)` over 100K distinct keys (100% exact with orphans & NULLs).
// Runs AFTER `rollupFromFiner` so an existing `GROUP BY fk` provider still wins (1 scan vs 2).
export function pushDistinctFkBelowJoin(root, model) {
  if (!model) return root;
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const tryPush = r => {
    if (r.k !== 'aggregate' || r.sets || !r.keys.length || !r.aggs.length || r.aggs.length > 2) return null;
    const { base, steps } = extractJoinChain(r.src);
    if (!steps.length || !steps.every(s => s.kind === 'left')) return null;
    if (base.k !== 'scan' && !(base.k === 'select' && base.src.k === 'scan')) return null;
    const leftCols = new Set(base.cols);
    for (const step of steps) {
      if (!matchFdStep(step, leftCols, model)) return null;
      for (const c of step.right.cols) leftCols.add(c);
    }
    const baseSet = new Set(base.cols);
    const cd = r.aggs.find(a => a.fn === 'count_distinct' && a.arg?.k === 'ref' && baseSet.has(a.arg.col) && !hasExtraExpr(a));
    if (!cd) return null;
    const fk = cd.arg.col;
    const nf = r.aggs.find(a => a !== cd && a.fn === 'max' && isNullFlagExpr(a.arg, fk) && !hasExtraExpr(a));
    if (r.aggs.length !== (nf ? 2 : 1)) return null;
    const usedBase = new Set();
    for (const k of r.keys) for (const c of deepRefs(k.expr)) if (baseSet.has(c)) usedBase.add(c);
    for (const s of steps) {
      if (hasExists(s.on)) return null;
      for (const c of deepRefs(s.on)) if (baseSet.has(c)) usedBase.add(c);
    }
    if ([...usedBase].some(c => c !== fk)) return null;
    if (!r.keys.some(k => [...deepRefs(k.expr)].some(c => !baseSet.has(c)))) return null;

    const fkOut = P.newCol(fk.name, fk.t, { lineage: fk.lineage, table: fk.table, nn: fk.nn });
    const d = P.distinct(P.projectAs(base, [{ col: fkOut, expr: P.ref(fk) }]));
    const fkMap = new Map([[fk, fkOut]]);
    let cur = d;
    for (const s of steps) cur = P.join('left', cur, s.right, subst(s.on, fkMap));
    const newKeys = r.keys.map(k => ({ ...k, expr: subst(k.expr, fkMap) }));
    const newAggs = r.aggs.map(a => (a === cd
      ? { col: a.col, fn: 'count_values', arg: P.ref(fkOut), extra: {} }
      : { col: a.col, fn: a.fn, arg: subst(a.arg, fkMap), extra: a.extra }));
    return { k: 'aggregate', src: cur, keys: newKeys, aggs: newAggs, cols: r.cols };
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);
    return tryPush(r) ?? r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

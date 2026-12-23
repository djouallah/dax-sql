import * as P from '../../plan.js';
import { mapKids, mapScalars, subst } from '../decorrelate.js';
import { deepRefs, extractJoinChain, buildJoinChain, matchFdStep, aggRefs, innerJoinKeyCols } from './helpers.js';

export function deferFdJoins(root, model) {
  if (!model) return root;
  const joinCols = innerJoinKeyCols(root);
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };

  const tryDeferAgg = r => {
    if (r.k !== 'aggregate' || !r.keys.length) return null;
    const { base, steps } = extractJoinChain(r.src);
    if (!steps.length) return null;
    // If >= 3 LEFT JOIN dimension steps feed keys into an enclosing INNER JOIN ON, keep the
    // GROUP BY barrier intact so optimizers cannot commute the INNER JOIN past a multi-table
    // LEFT JOIN chain (while preserving 1-2 dimension deferrals such as SQLBI 08/24).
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
        const { fkCol, dimCol, rightSet } = fd;
        const usedByLaterJoin = steps.slice(i + 1).some(s => s.on && [...deepRefs(s.on)].some(c => rightSet.has(c)));
        const usedByAgg = r.aggs.some(a => [...aggRefs(a)].some(c => rightSet.has(c)));
        const fkKey = r.keys.find(k => k.expr.k === 'ref' && k.expr.col === fkCol);
        const readsD = k => [...deepRefs(k.expr)].some(c => rightSet.has(c));
        const keptKeys = r.keys.filter(k => !readsD(k));
        const deferredKeys = r.keys.filter(readsD);
        if (!usedByLaterJoin && !usedByAgg && fkKey && deferredKeys.length && !(joinFedSteps >= 3 && deferredKeys.some(k => joinCols.has(k.col)))) {
          // Every non-D ref inside a deferred key must be exposed by a direct-ref kept key.
          const directKept = new Map();
          for (const k of keptKeys) if (k.expr.k === 'ref') directKept.set(k.expr.col, k);
          const allMapped = deferredKeys.every(k => [...deepRefs(k.expr)].every(c => rightSet.has(c) || directKept.has(c)));
          if (allMapped) {
            const innerSrc = buildJoinChain(base, steps, i);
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
            let innerAgg = { k: 'aggregate', src: innerSrc, keys: innerKeys, aggs: innerAggs, cols: [...innerKeys.map(k => k.col), ...innerAggs.map(a => a.col)] };
            innerAgg = tryDeferAgg(innerAgg) ?? innerAgg;
            const joined = P.join('left', innerAgg, step.right, P.eq(P.ref(freshMap.get(fkKey.col)), P.ref(dimCol)));
            const outItems = [
              ...r.keys.map(k => ({ col: k.col, expr: readsD(k) ? subst(k.expr, freshMap) : P.ref(freshMap.get(k.col)) })),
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

  const tryDeferDistinct = r => {
    if (r.k !== 'distinct' || r.src.k !== 'project') return null;
    const proj = r.src;
    const { base, steps } = extractJoinChain(proj.src);
    if (!steps.length) return null;
    let leftCols = new Set(base.cols);
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      const fd = matchFdStep(step, leftCols, model);
      if (fd) {
        const { fkCol, dimCol, rightSet } = fd;
        const usedByLaterJoin = steps.slice(i + 1).some(s => s.on && [...deepRefs(s.on)].some(c => rightSet.has(c)));
        const fkItem = proj.items.find(it => it.expr.k === 'ref' && it.expr.col === fkCol);
        const readsD = it => [...deepRefs(it.expr)].some(c => rightSet.has(c));
        const keptItems = proj.items.filter(it => !readsD(it));
        const deferredItems = proj.items.filter(readsD);
        if (!usedByLaterJoin && fkItem && deferredItems.length) {
          const directKept = new Map();
          for (const it of keptItems) if (it.expr.k === 'ref') directKept.set(it.expr.col, it);
          const allMapped = deferredItems.every(it => [...deepRefs(it.expr)].every(c => rightSet.has(c) || directKept.has(c)));
          if (allMapped) {
            const innerSrc = buildJoinChain(base, steps, i);
            const freshMap = new Map();
            const innerItems = keptItems.map(it => {
              const fc = P.newCol(it.col.name, it.col.t, { lineage: it.col.lineage, table: it.col.table, nn: it.col.nn });
              freshMap.set(it.col, fc);
              if (it.expr.k === 'ref') freshMap.set(it.expr.col, fc);
              return { col: fc, expr: it.expr };
            });
            let innerDist = P.distinct(P.projectAs(innerSrc, innerItems));
            innerDist = tryDeferDistinct(innerDist) ?? innerDist;
            const joined = P.join('left', innerDist, step.right, P.eq(P.ref(freshMap.get(fkItem.col)), P.ref(dimCol)));
            const outItems = proj.items.map(it => ({
              col: it.col,
              expr: readsD(it) ? subst(it.expr, freshMap) : P.ref(freshMap.get(it.col)),
            }));
            return P.projectAs(joined, outItems);
          }
        }
      }
      for (const c of step.right.cols) leftCols.add(c);
    }
    return null;
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);
    return tryDeferAgg(r) ?? tryDeferDistinct(r) ?? r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

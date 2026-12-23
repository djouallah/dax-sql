import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, free, subst, existsOf } from '../decorrelate.js';
import { hasExists, hasExtraExpr, deepRefs, isOneSideKey, extractJoinChain, uniqueOnCols } from './helpers.js';

// Push closed 1-FK additive aggregates below a join chain (`(fact [⋈ semi]* ⟕ dim [⋈ map]*) γ_{K; aggs}`
// -> `((fact [⋈ semi]*) γ_{fk; aggs}) ⟕ dim [⋈ map]* γ_{K; outerAggs}`), mirroring lower.js:belowJoins
// for closed aggregates synthesized after lowering (time-intelligence CTEs like SQLBI 03/04/18/26-29,
// and fan-out period mappings like TPC-DS fuzz-0060).
export function pushAdditiveAggBelowJoin(root, model, tableRows) {
  if (!model) return root;
  const OVER = { sum: 'sum', min: 'min', max: 'max', count_values: 'sum', count_star: 'sum' };
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const isOneToOneSemi = (step, fkCol) => {
    if (step.kind !== 'inner' || step.on?.k !== 'pop' || step.on.op !== 'eq') return false;
    const rs = new Set(step.right.cols);
    const [a, b] = step.on.a;
    if (a.k !== 'ref' || b.k !== 'ref') return false;
    const rCol = rs.has(a.col) ? a.col : rs.has(b.col) ? b.col : null;
    const lCol = rCol === a.col ? b.col : a.col;
    if (!rCol || lCol !== fkCol) return false;
    return uniqueOnCols(step.right, [rCol]) || (step.right.k === 'scan' && isOneSideKey(rCol.lineage, model));
  };
  const tryPush = r => {
    if (r.k !== 'aggregate' || r.sets || !r.keys.length || !r.aggs.length) return null;
    if (free(r).size) return null;
    const { base, steps } = extractJoinChain(r.src);
    if (!steps.length) return null;
    if (base.k !== 'scan' && !(base.k === 'select' && base.src.k === 'scan')) return null;
    const baseTable = base.k === 'scan' ? base.table : base.src.table;
    const baseSet = new Set(base.cols);
    if (!r.aggs.every(a => OVER[a.fn] && !a.extra?.exact && !hasExtraExpr(a)
      && (!a.arg || (!hasExists(a.arg) && [...deepRefs(a.arg)].every(c => baseSet.has(c)))))) return null;
    if (r.keys.some(k => hasExists(k.expr))) return null;
    if (steps.some(s => s.on && existsOf(s.on).some(ex => [...free(ex)].some(c => baseSet.has(c))))) return null;
    const baseUsed = new Set();
    for (const k of r.keys) for (const c of deepRefs(k.expr)) if (baseSet.has(c)) baseUsed.add(c);
    for (const s of steps) if (s.on) for (const c of deepRefs(s.on)) if (baseSet.has(c)) baseUsed.add(c);
    if (baseUsed.size !== 1) return null;
    const [fkCol] = baseUsed;
    if (fkCol.lineage && (fkCol.lineage.unique || baseTable.key === fkCol.lineage)) return null;
    if (!r.keys.some(k => [...deepRefs(k.expr)].some(c => !baseSet.has(c)))) return null;

    // Keep cheap leading 1-to-1 semi-joins on `fkCol` below the pre-aggregate so selective filtering
    // happens before hashing, but push below semi-joins that themselves contain correlated/window
    // work (e.g. SQLBI 12 & 50 TOPN semi-joins) so the fact pre-aggregate matches plain `GROUP BY fk`.
    const relHasSubOrWin = node => {
      if (!node || typeof node !== 'object') return false;
      if (node.k === 'window') return true;
      if (scalarsOf(node).some(hasExists)) return true;
      return kids(node).some(relHasSubOrWin);
    };
    let split = 0;
    while (split < steps.length && isOneToOneSemi(steps[split], fkCol) && !relHasSubOrWin(steps[split].right)) split++;
    if (split >= steps.length) return null;
    // Don't self-pre-aggregate a 1-step join against the same table.
    const rest = steps.slice(split);
    if (rest.length === 1 && rest[0].right.k === 'scan' && rest[0].right.table === baseTable) return null;
    if (typeof tableRows === 'function' && rest.length === 1 && rest[0].kind === 'left' && rest[0].right.k === 'scan') {
      const factRows = tableRows(baseTable), dimRows = tableRows(rest[0].right.table);
      if (typeof factRows === 'number' && factRows > 0 && typeof dimRows === 'number' && dimRows >= 0.25 * factRows) return null;
    }
    // Verify remaining steps don't reference columns from the leading semi-joins.
    const semiCols = new Set();
    for (let i = 0; i < split; i++) for (const c of steps[i].right.cols) semiCols.add(c);
    if (semiCols.size) {
      if (r.keys.some(k => [...deepRefs(k.expr)].some(c => semiCols.has(c)))) return null;
      if (rest.some(s => s.on && [...deepRefs(s.on)].some(c => semiCols.has(c)))) return null;
    }

    let innerSrc = base;
    for (let i = 0; i < split; i++) innerSrc = P.join(steps[i].kind, innerSrc, steps[i].right, steps[i].on);
    const fkOut = P.newCol(fkCol.name, fkCol.t, { lineage: fkCol.lineage, table: fkCol.table, nn: fkCol.nn });
    const innerAggs = r.aggs.map(a => ({
      col: P.newCol(a.col.name, a.col.t, { nn: a.col.nn }),
      fn: a.fn,
      arg: a.arg,
      extra: a.extra,
    }));
    const inner = {
      k: 'aggregate',
      src: innerSrc,
      keys: [{ col: fkOut, expr: P.ref(fkCol) }],
      aggs: innerAggs,
      cols: [fkOut, ...innerAggs.map(a => a.col)],
    };
    const fkMap = new Map([[fkCol, fkOut]]);
    let cur = inner;
    for (const s of rest) cur = P.join(s.kind, cur, s.right, s.on && subst(s.on, fkMap));
    const outerKeys = r.keys.map(k => ({ col: k.col, expr: subst(k.expr, fkMap) }));
    const outerAggs = r.aggs.map((a, i) => ({
      col: a.col,
      fn: OVER[a.fn],
      arg: P.ref(innerAggs[i].col),
      extra: { ...a.extra, t: a.col.t },
    }));
    return { k: 'aggregate', src: cur, keys: outerKeys, aggs: outerAggs, cols: r.cols };
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);
    return tryPush(r) ?? r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

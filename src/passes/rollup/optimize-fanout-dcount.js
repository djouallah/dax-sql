import * as P from '../../plan.js';
import { mapKids, mapScalars, free, subst } from '../decorrelate.js';
import { clone } from '../clone.js';
import { hasExists, hasExtraExpr, INEQ, deepRefs, aggRefs, isNullFlagExpr, uniqueOnCols } from './helpers.js';

// Optimize cumulative monotonic `COUNT(DISTINCT k)` over a period-to-date mapping (`d <= max_d(p)` or
// `d >= min_d(p)`) via `first_seen = γ_{k; MIN/MAX(d)}(σ_{d IS NOT NULL} L)` -> `by_date = γ_{d; COUNT(k), MAX(k IS NULL)}`
// -> `by_date ⋈_{d <= max_d(p)} P_bounds` -> `γ_{p; SUM(cnt), MAX(has_null)}`, collapsing O(|L| × |P|)
// blowups (e.g. TPC-DS adv-r2-asof-customers-to-date: 265.6M -> 180K rows) to O(|distinct d| × |P|).
// Also pre-deduplicates `(k, joinKey)` before general non-monotonic fan-out mapping joins under
// duplicate-insensitive aggregates (`COUNT(DISTINCT)`, `MIN`, `MAX`).
export function optimizeFanoutDcount(root, model) {
  if (!model) return root;
  const FLIP = { le: 'ge', lt: 'gt', ge: 'le', gt: 'lt' };
  const MONO_T = new Set(['date', 'datetime', 'int']);
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };

  // Match `M` as a monotonic range mapping: `DISTINCT?(PROJECT?(P_bounds JOIN SCAN D ON d op bound))`.
  // Returns { def, pBounds, dScan, dCol, op, boundExpr, colToP: Map<mCol, pCol>, mDateCol } or null.
  const matchMonotonicMap = (mRel, mDateCol, keyMCols) => {
    let cur = mRel, def = null;
    const toInner = new Map(mRel.cols.map(c => [c, c]));
    const compose = nextMap => {
      for (const [k, v] of toInner) toInner.set(k, nextMap.get(v) ?? null);
    };
    const seenDefs = new Set();
    for (;;) {
      if (cur.k === 'shared' && cur.def?.rel && !seenDefs.has(cur.def)) {
        seenDefs.add(cur.def);
        def = cur.def;
        compose(new Map(cur.cols.map((c, i) => [c, cur.picks[i]])));
        cur = cur.def.rel;
        continue;
      }
      if (cur.k === 'distinct') { cur = cur.src; continue; }
      if (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
        compose(new Map(cur.items.map(i => [i.col, i.expr.col])));
        cur = cur.src;
        continue;
      }
      break;
    }
    if (cur.k !== 'join' || cur.kind !== 'inner') return null;
    const [pBounds, dScan] = cur.right.k === 'scan' ? [cur.left, cur.right] : [cur.right, cur.left], pred = cur.on;
    if (dScan.k !== 'scan' || free(pBounds).size) return null;
    const dCol = toInner.get(mDateCol);
    if (!dCol || !dScan.cols.includes(dCol) || !MONO_T.has(dCol.t)) return null;
    const pSet = new Set(pBounds.cols);
    const colToP = new Map();
    for (const kc of keyMCols) {
      const pc = toInner.get(kc);
      if (!pc || !pSet.has(pc)) return null;
      colToP.set(kc, pc);
    }
    if (pred?.k !== 'pop' || !INEQ.has(pred.op) || pred.a.length !== 2) return null;
    const isDateSide = x => {
      if (x.k === 'ref' && x.col === dCol) return true;
      if (x.k === 'pop' && x.op === 'coalesce' && x.a.length === 2
        && x.a[0]?.k === 'ref' && x.a[0].col === dCol && x.a[1]?.k === 'lit') return true;
      return false;
    };
    const [a, b] = pred.a;
    let op, boundExpr;
    if (isDateSide(a) && !hasExists(b) && [...deepRefs(b)].every(c => pSet.has(c))) {
      op = pred.op;
      boundExpr = b;
    } else if (isDateSide(b) && !hasExists(a) && [...deepRefs(a)].every(c => pSet.has(c))) {
      op = FLIP[pred.op];
      boundExpr = a;
    } else return null;
    if (boundExpr.t !== dCol.t) return null;
    return { def, pBounds, dScan, dCol, op, boundExpr, colToP };
  };

  // Strip a redundant semi-join on `L` that merely pre-filters `fk` against the same `def` mapping.
  const stripRedundantSemi = (lRel, dTable, def) => {
    if (!def || lRel.k !== 'join' || lRel.kind !== 'left' || lRel.right.k !== 'scan' || lRel.right.table !== dTable) return lRel;
    const inner = lRel.left;
    if (inner.k !== 'join' || inner.kind !== 'inner') return lRel;
    let s = inner.right;
    if (s.k === 'distinct') s = s.src;
    if (s.k === 'project') s = s.src;
    if (s.k !== 'join' || s.kind !== 'inner') return lRel;
    const hasSameDef = (s.left.k === 'shared' && s.left.def === def && s.right.k === 'scan' && s.right.table === dTable)
      || (s.right.k === 'shared' && s.right.def === def && s.left.k === 'scan' && s.left.table === dTable);
    if (!hasSameDef) return lRel;
    // Ensure lRel.on doesn't reference the semi-join's columns.
    const semiSet = new Set(inner.right.cols);
    if ([...deepRefs(lRel.on)].some(c => semiSet.has(c))) return lRel;
    return P.join('left', inner.left, lRel.right, lRel.on);
  };

  const tryMonotonic = r => {
    if (r.k !== 'aggregate' || r.sets || !r.keys.length || !r.aggs.length || r.aggs.length > 2) return null;
    if (free(r).size) return null;
    if (r.src.k !== 'join' || r.src.kind !== 'inner' || r.src.on?.k !== 'pop' || r.src.on.op !== 'eq') return null;
    const [oa, ob] = r.src.on.a;
    if (oa.k !== 'ref' || ob.k !== 'ref') return null;
    const lSet = new Set(r.src.left.cols), rSet = new Set(r.src.right.cols);
    // Identify which side is L (fact + date) and which is M (monotonic period mapping).
    let L, M, lDateCol, mDateCol, lCols, mCols;
    if (lSet.has(oa.col) && rSet.has(ob.col)) {
      L = r.src.left; M = r.src.right; lDateCol = oa.col; mDateCol = ob.col; lCols = lSet; mCols = rSet;
    } else if (rSet.has(oa.col) && lSet.has(ob.col)) {
      L = r.src.left; M = r.src.right; lDateCol = ob.col; mDateCol = oa.col; lCols = lSet; mCols = rSet;
    } else return null;
    // Try both orientations in case M is on the left.
    const tryOrient = (L, M, lDateCol, mDateCol, lCols, mCols) => {
      if (!r.keys.every(k => k.expr.k === 'ref' && mCols.has(k.expr.col) && k.expr.col !== mDateCol)) return null;
      const cd = r.aggs.find(a => a.fn === 'count_distinct' && a.arg?.k === 'ref' && lCols.has(a.arg.col) && !hasExtraExpr(a));
      if (!cd) return null;
      const kCol = cd.arg.col;
      const nf = r.aggs.find(a => a !== cd && a.fn === 'max' && isNullFlagExpr(a.arg, kCol) && !hasExtraExpr(a));
      if (r.aggs.length !== (nf ? 2 : 1)) return null;
      const keyMCols = r.keys.map(k => k.expr.col);
      const map = matchMonotonicMap(M, mDateCol, keyMCols);
      if (!map) return null;
      // Ensure every non-null value of `lDateCol` from `L` belongs to `map.dScan.table` (`dCol`).
      if (!lDateCol.lineage || lDateCol.lineage !== map.dCol.lineage) return null;
      const lClean = stripRedundantSemi(L, map.dScan.table, map.def);
      const aggFn = (map.op === 'le' || map.op === 'lt') ? 'min' : 'max';
      const boundAggFn = (map.op === 'le' || map.op === 'lt') ? 'max' : 'min';

      // 1. firstSeen = SELECT k, MIN/MAX(l_date) AS first_d FROM (σ_{l_date IS NOT NULL} L) GROUP BY k
      const nonNullL = P.select(lClean, P.notNull(P.ref(lDateCol)));
      const k1 = P.newCol(kCol.name, kCol.t, { lineage: kCol.lineage, table: kCol.table, nn: kCol.nn });
      const d1 = P.newCol(lDateCol.name, lDateCol.t, { lineage: lDateCol.lineage, table: lDateCol.table, nn: true });
      const firstSeen = {
        k: 'aggregate',
        src: nonNullL,
        keys: [{ col: k1, expr: P.ref(kCol) }],
        aggs: [{ col: d1, fn: aggFn, arg: P.ref(lDateCol), extra: {} }],
        cols: [k1, d1],
      };

      // 2. byDate = SELECT first_d, COUNT(k) AS new_cnt [, MAX(k IS NULL) AS has_null] FROM firstSeen GROUP BY first_d
      const d2 = P.newCol(d1.name, d1.t, { lineage: d1.lineage, table: d1.table, nn: true });
      const cntCol = P.newCol('cnt', 'int');
      const byDateAggs = [{ col: cntCol, fn: 'count_values', arg: P.ref(k1), extra: {} }];
      let nullCol = null;
      if (nf) {
        nullCol = P.newCol('nf', 'int');
        byDateAggs.push({
          col: nullCol,
          fn: 'max',
          arg: { k: 'case', w: [[P.isNull(P.ref(k1)), { k: 'lit', v: 1, t: 'int' }]], e: { k: 'lit', v: 0, t: 'int' }, t: 'int' },
          extra: {},
        });
      }
      const byDate = {
        k: 'aggregate',
        src: firstSeen,
        keys: [{ col: d2, expr: P.ref(d1) }],
        aggs: byDateAggs,
        cols: [d2, ...byDateAggs.map(a => a.col)],
      };

      // 3. pAgg = SELECT pKeys..., MAX/MIN(boundExpr) AS bnd FROM clone(P_bounds) GROUP BY pKeys...
      const pbCopy = clone(map.pBounds);
      const pKeys = r.keys.map(k => {
        const origP = map.colToP.get(k.expr.col);
        const mappedP = pbCopy.map.get(origP);
        const pk = P.newCol(k.col.name, k.col.t, { lineage: k.col.lineage, table: k.col.table, nn: k.col.nn });
        return { origKey: k, outCol: pk, expr: P.ref(mappedP) };
      });
      const bndCol = P.newCol('bnd', map.dCol.t);
      const pAgg = {
        k: 'aggregate',
        src: pbCopy.rel,
        keys: pKeys.map(pk => ({ col: pk.outCol, expr: pk.expr })),
        aggs: [{ col: bndCol, fn: boundAggFn, arg: subst(map.boundExpr, pbCopy.map), extra: {} }],
        cols: [...pKeys.map(pk => pk.outCol), bndCol],
      };

      // 4. finalAgg = SELECT pKeys..., SUM(cnt) AS cd.col [, MAX(has_null) AS nf.col]
      //               FROM byDate JOIN pAgg ON (d2 op bndCol) GROUP BY pKeys...
      const joined = P.join('inner', byDate, pAgg, { k: 'pop', op: map.op, a: [P.ref(d2), P.ref(bndCol)], t: 'bool' });
      const outKeys = pKeys.map(pk => ({ col: pk.origKey.col, expr: P.ref(pk.outCol) }));
      const outAggs = r.aggs.map(a => (a === cd
        ? { col: a.col, fn: 'sum', arg: P.ref(cntCol), extra: { t: 'int' } }
        : { col: a.col, fn: 'max', arg: P.ref(nullCol), extra: {} }));
      return { k: 'aggregate', src: joined, keys: outKeys, aggs: outAggs, cols: r.cols };
    };
    return tryOrient(L, M, lDateCol, mDateCol, lCols, mCols) ?? tryOrient(M, L, mDateCol, lDateCol, mCols, lCols);
  };

  // Fallback for non-monotonic fan-out mapping joins under duplicate-insensitive aggregates:
  // deduplicate `(aggCols, joinCols)` on the fact side BEFORE multiplying by the mapping table.
  const tryDedupFanout = r => {
    if (r.k !== 'aggregate' || r.sets || !r.keys.length || !r.aggs.length) return null;
    if (!r.aggs.every(a => (a.fn === 'count_distinct' || a.fn === 'min' || a.fn === 'max') && !hasExtraExpr(a))) return null;
    if (r.src.k !== 'join' || r.src.kind !== 'inner' || !r.src.on) return null;
    const L = r.src.left, M = r.src.right;
    if (L.k === 'distinct' || L.k === 'aggregate' || M.k === 'scan' || M.cols.length < 2) return null;
    const lSet = new Set(L.cols), mSet = new Set(M.cols);
    const onM = [...deepRefs(r.src.on)].filter(c => mSet.has(c));
    if (!onM.length || uniqueOnCols(M, onM)) return null;
    if (!r.keys.some(k => [...deepRefs(k.expr)].some(c => mSet.has(c) && !onM.includes(c)))) return null;
    const neededL = new Set();
    for (const c of deepRefs(r.src.on)) if (lSet.has(c)) neededL.add(c);
    for (const k of r.keys) for (const c of deepRefs(k.expr)) if (lSet.has(c)) neededL.add(c);
    for (const a of r.aggs) for (const c of aggRefs(a)) if (lSet.has(c)) neededL.add(c);
    if (!neededL.size || neededL.size > 3) return null;
    const colMap = new Map();
    const items = [...neededL].map(c => {
      const nc = P.newCol(c.name, c.t, { lineage: c.lineage, table: c.table, nn: c.nn });
      colMap.set(c, nc);
      return { col: nc, expr: P.ref(c) };
    });
    const dedupL = P.distinct(P.projectAs(L, items));
    const joined = P.join('inner', dedupL, M, subst(r.src.on, colMap));
    return {
      k: 'aggregate',
      src: joined,
      keys: r.keys.map(k => ({ ...k, expr: subst(k.expr, colMap) })),
      aggs: r.aggs.map(a => ({ ...a, arg: a.arg && subst(a.arg, colMap) })),
      cols: r.cols,
    };
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);
    return tryMonotonic(r) ?? tryDedupFanout(r) ?? r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

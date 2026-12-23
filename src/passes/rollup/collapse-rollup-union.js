import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, free, refsOf, subst } from '../decorrelate.js';
import { text } from '../fuse.js';
import { clone } from '../clone.js';
import { hasExtraExpr } from './helpers.js';

// --- 5f. Collapse ROLLUP UNION ALL over a shared base aggregate into GROUPING SETS (16, etc.) ---
// When every branch of a UNION ALL reads the same shared aggregate B (either B directly or an
// additive SUM/MIN/MAX rollup of B on a subset of B's stored grouping keys), rewrite the entire
// UNION ALL into a single standard Substrait AggregateRel with multiple `groupings` (`sets`) and
// its 0-based `setCol` index. Eliminates 4x-14x CTE fan-out on non-materializing engines
// (DataFusion, T-SQL) and scans the fact table once on every engine.
export function collapseRollupUnion(root) {
  const OVER_SET = { sum: 'sum', min: 'min', max: 'max' };
  const hasError = x => {
    if (!x || typeof x !== 'object') return false;
    if (x.k === 'pop' && x.op === 'call' && x.name === 'error') return true;
    if (x.k === 'exists') return relHasError(x.rel);
    if (x.k === 'case') return x.w.some(([c, v]) => hasError(c) || hasError(v)) || hasError(x.e);
    if (Array.isArray(x.a)) return x.a.some(hasError);
    return false;
  };
  const relHasError = r => {
    if (!r || typeof r !== 'object') return false;
    if (scalarsOf(r).some(hasError)) return true;
    return kids(r).some(relHasError);
  };
  const substExpr = (x, map, budget) => {
    if (!x || typeof x !== 'object') return x;
    if (--budget.left < 0) return null;
    if (x.k === 'ref') return map.has(x.col) ? map.get(x.col) : x;
    if (x.k === 'exists') {
      // Only allow uncorrelated EXISTS (e.g. blank-row probe `SELECT 1 FROM product WHERE col IS NULL`).
      if ([...free(x.rel)].some(c => map.has(c))) return null;
      return x;
    }
    if (x.k === 'case') {
      const w = [];
      for (const [c, v] of x.w) {
        const sc = substExpr(c, map, budget), sv = substExpr(v, map, budget);
        if (!sc || !sv) return null;
        w.push([sc, sv]);
      }
      const e = x.e == null ? x.e : substExpr(x.e, map, budget);
      if (x.e != null && !e) return null;
      return { ...x, w, e };
    }
    if (Array.isArray(x.a)) {
      const a = [];
      for (const y of x.a) {
        const sy = substExpr(y, map, budget);
        if (!sy) return null;
        a.push(sy);
      }
      return { ...x, a };
    }
    return x;
  };
  const tryCollapse = u => {
    if (u.k !== 'union' || u.srcs.length < 2) return null;
    let baseDef = null, baseAgg = null;
    const branches = [];
    const seenSets = new Set();

    // Hoist any outermost select predicate that is identical across all branches (e.g.
    // SUMMARIZECOLUMNS's `m0 IS NOT NULL OR m1 IS NOT NULL ...`) above the final project so we
    // don't inline measure formulas into both SELECT and WHERE.
    let sharedOuterPred = null;
    if (u.srcs.every(s => s.k === 'select')) {
      const remapped = u.srcs.map((s, j) => {
        const m = new Map();
        for (let i = 0; i < u.cols.length; i++) m.set(u.picks[j][i], u.cols[i]);
        if ([...refsOf(s.pred)].some(c => !m.has(c))) return null;
        return subst(s.pred, m);
      });
      if (remapped.every(Boolean)) {
        const k0 = text(remapped[0], new Map());
        if (remapped.every(p => text(p, new Map()) === k0)) sharedOuterPred = remapped[0];
      }
    }

    for (let j = 0; j < u.srcs.length; j++) {
      let cur = sharedOuterPred ? u.srcs[j].src : u.srcs[j];
      let outExprs = u.picks[j].map(c => P.ref(c));
      let preds = [];
      const budget = { left: 2000 };
      while (cur.k === 'select' || cur.k === 'project') {
        if (cur.k === 'select') {
          preds.push(cur.pred);
          cur = cur.src;
        } else {
          const pMap = new Map(cur.items.map(i => [i.col, i.expr]));
          const nextOut = [], nextPreds = [];
          for (const e of outExprs) {
            const se = substExpr(e, pMap, budget);
            if (!se) return null;
            nextOut.push(se);
          }
          for (const p of preds) {
            const sp = substExpr(p, pMap, budget);
            if (!sp) return null;
            nextPreds.push(sp);
          }
          outExprs = nextOut;
          preds = nextPreds;
          cur = cur.src;
        }
      }
      if (outExprs.some(hasError) || preds.some(hasError)) return null;

      let def = null, set = null, colToBaseIdx = new Map();
      const unwrapRefProj = node => {
        let s = node, pMap = new Map(node.cols.map(c => [c, c]));
        while (s.k === 'project' && s.items.every(i => i.expr.k === 'ref')) {
          const m = new Map(s.items.map(i => [i.col, i.expr.col]));
          for (const [k, v] of pMap) if (m.has(v)) pMap.set(k, m.get(v));
          s = s.src;
        }
        return { leaf: s, pMap };
      };
      // Follow single-hop shared wrapper around a rollup aggregate (`b1 -> shared(def#3)` where
      // `def#3 = aggregate(shared(def#2))`), before `inline` has eliminated single-read rollup defs.
      let leafColMap = null;
      if (cur.k === 'shared' && cur.def.rel.k === 'aggregate' && !cur.def.rel.sets) {
        const inner = unwrapRefProj(cur.def.rel.src).leaf;
        if (inner.k === 'shared' && inner.def.rel.k === 'aggregate' && !inner.def.rel.sets) {
          leafColMap = new Map(cur.cols.map((c, i) => [c, cur.picks[i]]));
          cur = cur.def.rel;
        }
      }
      if (cur.k === 'shared' && cur.def.rel.k === 'aggregate' && !cur.def.rel.sets) {
        def = cur.def;
        const B = def.rel;
        set = B.keys.map((_, i) => i);
        for (let i = 0; i < cur.cols.length; i++) {
          const idx = B.cols.indexOf(cur.picks[i]);
          if (idx < 0) return null;
          colToBaseIdx.set(cur.cols[i], idx);
        }
      } else if (cur.k === 'aggregate' && !cur.sets) {
        const { leaf: sh, pMap: shProj } = unwrapRefProj(cur.src);
        if (sh.k !== 'shared' || sh.def.rel.k !== 'aggregate' || sh.def.rel.sets) return null;
        def = sh.def;
        const B = def.rel;
        const shToBaseIdx = new Map(sh.cols.map((c, i) => [c, B.cols.indexOf(sh.picks[i])]));
        const sMap = new Map();
        for (const [c, shCol] of shProj) sMap.set(c, shToBaseIdx.get(shCol));
        set = [];
        const usedKeys = new Set();
        const aggColToBase = new Map();
        for (const k of cur.keys) {
          if (k.expr.k !== 'ref') return null;
          const idx = sMap.get(k.expr.col);
          if (idx == null || idx < 0 || idx >= B.keys.length || usedKeys.has(idx)) return null;
          usedKeys.add(idx);
          set.push(idx);
          aggColToBase.set(k.col, idx);
        }
        for (const a of cur.aggs) {
          if (a.arg?.k !== 'ref' || hasExtraExpr(a)) return null;
          const idx = sMap.get(a.arg.col);
          if (idx == null || idx < B.keys.length || idx >= B.keys.length + B.aggs.length) return null;
          const ba = B.aggs[idx - B.keys.length];
          if (OVER_SET[ba.fn] !== a.fn || hasExtraExpr(ba) || !!a.extra?.exact !== !!ba.extra?.exact) return null;
          aggColToBase.set(a.col, idx);
        }
        if (leafColMap) {
          for (const [outC, aggC] of leafColMap) {
            const idx = aggColToBase.get(aggC);
            if (idx == null) return null;
            colToBaseIdx.set(outC, idx);
          }
        } else {
          colToBaseIdx = aggColToBase;
        }
      } else {
        return null;
      }

      if (!baseDef) {
        baseDef = def;
        baseAgg = def.rel;
        if (!baseAgg.keys.length || free(baseAgg).size) return null;
        // Require plain stored model column refs so GROUPING(col) is always simple and unfolded across all 4 engines.
        if (!baseAgg.keys.every(k => k.expr.k === 'ref' && k.expr.col.lineage && !k.expr.col.lineage.expr)) return null;
      } else if (def !== baseDef) {
        return null;
      }

      const sig = [...set].sort((a, b) => a - b).join(',');
      if (seenSets.has(sig)) return null;
      seenSets.add(sig);
      branches.push({ set, colToBaseIdx, outExprs, preds });
    }

    // Substrait requires every grouping expression in `groupingExpressions` to appear in at least one set.
    const covered = new Set(branches.flatMap(b => b.set));
    if (covered.size !== baseAgg.keys.length) return null;

    // Clone baseAgg and turn it into a single multi-grouping-set AggregateRel.
    const bc = clone(baseAgg);
    const B = bc.rel;
    const sets = branches.map(b => b.set);
    for (let i = 0; i < B.keys.length; i++) {
      if (!sets.every(s => s.includes(i))) B.keys[i].col.nn = false;
    }
    const setCol = P.newCol('gset', 'int', { nn: true });
    const G = { ...B, sets, setCol, cols: [...B.keys.map(k => k.col), ...B.aggs.map(a => a.col), setCol] };

    // Remap each branch's output expressions and predicates onto G's columns.
    const mapped = branches.map(b => {
      const m = new Map();
      for (const [col, idx] of b.colToBaseIdx) m.set(col, P.ref(G.cols[idx]));
      const budget = { left: 4000 };
      const outExprs = b.outExprs.map(e => substExpr(e, m, budget));
      const preds = b.preds.map(p => substExpr(p, m, budget));
      if (outExprs.some(e => !e) || preds.some(p => !p)) return null;
      const pred = preds.length ? P.and(preds) : P.TRUE;
      return { set: b.set, outExprs, pred };
    });
    if (mapped.some(x => !x)) return null;

    const exprKey = e => text(e, new Map());
    const combine = (exprs, t) => {
      const firstKey = exprKey(exprs[0]);
      if (exprs.every(e => exprKey(e) === firstKey)) return exprs[0];
      // Direct rolled-up key optimization: if every branch with key i active emits ref(G.keys[i])
      // and every branch with key i rolled up emits NULL literal, G.keys[i] already produces it directly!
      for (let i = 0; i < B.keys.length; i++) {
        const kCol = B.keys[i].col;
        const ok = mapped.every((b, j) => (b.set.includes(i)
          ? (exprs[j].k === 'ref' && exprs[j].col === kCol)
          : (exprs[j].k === 'lit' && exprs[j].v === null)));
        if (ok) return P.ref(kCol);
      }
      // Ensure NULL literals carry the union column's type so CASE branches have uniform SQL types.
      const typed = exprs.map(e => (e.k === 'lit' && e.v === null && e.t !== t ? { ...e, t } : e));
      return {
        k: 'case',
        w: typed.slice(0, -1).map((e, j) => [P.eq(P.ref(setCol), { k: 'lit', v: j, t: 'int', nn: true }), e]),
        e: typed.at(-1),
        t,
      };
    };

    const branchPreds = mapped.map(b => b.pred);
    const allTrue = branchPreds.every(p => p.k === 'pop' && p.op === 'true');
    const predKey0 = exprKey(branchPreds[0]);
    const combinedPred = branchPreds.every(p => exprKey(p) === predKey0)
      ? branchPreds[0]
      : P.or(branchPreds.map((p, j) => (p.k === 'pop' && p.op === 'true'
        ? P.eq(P.ref(setCol), { k: 'lit', v: j, t: 'int', nn: true })
        : P.and([P.eq(P.ref(setCol), { k: 'lit', v: j, t: 'int', nn: true }), p]))));
    const filtered = allTrue ? G : P.select(G, combinedPred);
    const outItems = u.cols.map((c, i) => ({ col: c, expr: combine(mapped.map(b => b.outExprs[i]), c.t) }));
    const proj = P.projectAs(filtered, outItems);
    return sharedOuterPred ? P.select(proj, sharedOuterPred) : proj;
  };

  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);
    if (r.k === 'union') {
      const collapsed = tryCollapse(r);
      if (collapsed) return collapsed;
    }
    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 5g. Fuse sibling joins, and single-pass cumulative/total windows ---
//   1. Sibling join fusion: deduplicates identical 1-row CROSS JOINs, merges sibling 0-key CROSS JOIN
//      aggregates over the same canonical source, and fuses sibling LEFT JOINs on the same key whose
//      right sides are window stacks over the same canonical unique-on-key base (e.g. SQLBI 35 RANKX).
//   2. Single-pass cumulative & total window rewrite: rewrites `SUMX(FILTER(ALL(T), [M] >= curM), [M])`
//      self-joins into `SUM(m) OVER (ORDER BY COALESCE(m, 0) DESC)` and superset `CROSS JOIN SUM(v)`
//      totals into `SUM(m) OVER ()` (e.g. SQLBI 09 & 10: 4 fact scans -> 1, O(N^2) -> O(N log N)).

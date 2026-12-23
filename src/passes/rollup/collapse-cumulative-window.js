import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, free, existsOf } from '../decorrelate.js';
import { hasExtraExpr, uniqueOnCols, isOneRow, canonExpanded, unwrapRefProject } from './helpers.js';

export function collapseCumulativeWindow(root, model) {
  const canonMemo = new WeakMap();
  // Build column-producer map to verify a measure cannot produce NaN (no div/pow/log/sqrt).
  const made = new Map();
  const seenIdx = new Set();
  const index = r => {
    if (!r || seenIdx.has(r)) return;
    seenIdx.add(r);
    kids(r).forEach(index);
    for (const x of scalarsOf(r)) existsOf(x).forEach(index);
    if (r.k === 'aggregate') {
      r.aggs.forEach(a => made.set(a.col, { agg: a }));
      r.keys.forEach(k => made.set(k.col, { expr: k.expr }));
    } else if (r.k === 'project') r.items.forEach(i => made.set(i.col, { expr: i.expr }));
    else if (r.k === 'shared') { index(r.def.rel); r.cols.forEach((c, i) => made.set(c, { expr: P.ref(r.picks[i]) })); }
    else if (r.k === 'union') r.cols.forEach((c, i) => made.set(c, { cols: r.picks.map(p => p[i]) }));
  };
  for (const d of root.defs ?? []) index(d.rel);
  index(root.src);

  const SAFE_OPS = new Set(['add', 'sub', 'mul', 'neg', 'coalesce', 'cast', 'eq', 'ne', 'lt', 'le', 'gt', 'ge', 'key', 'and', 'or', 'not', 'isnull', 'notnull']);
  const SAFE_AGGS = new Set(['sum', 'min', 'max', 'count_values', 'count_star', 'count_distinct']);
  const noNaNExpr = (x, visiting) => {
    if (!x || typeof x !== 'object') return true;
    if (x.k === 'lit') return typeof x.v !== 'number' || Number.isFinite(x.v);
    if (x.k === 'ref') return noNaNCol(x.col, visiting);
    if (x.k === 'case') return x.w.every(([c, v]) => noNaNExpr(c, visiting) && noNaNExpr(v, visiting)) && (!x.e || noNaNExpr(x.e, visiting));
    if (x.k === 'pop') return SAFE_OPS.has(x.op) && x.a.every(y => noNaNExpr(y, visiting));
    return false;
  };
  const noNaNCol = (col, visiting = new Set()) => {
    if (col.t === 'int' || col.t === 'decimal' || col.t === 'date' || col.t === 'datetime' || col.t === 'bool') return true;
    if (visiting.has(col)) return true;
    visiting.add(col);
    const m = made.get(col);
    if (!m) return true; // base table scan column
    if (m.agg) return SAFE_AGGS.has(m.agg.fn) && (!m.agg.arg || noNaNExpr(m.agg.arg, visiting));
    if (m.expr) return noNaNExpr(m.expr, visiting);
    if (m.cols) return m.cols.every(c => noNaNCol(c, visiting));
    return false;
  };

  // Unwrap an optional NaN guard: `CASE WHEN isnan(x) OR isnan(y) THEN FALSE ELSE cmp END` -> `cmp`.
  const unwrapNanGuard = pred => {
    if (pred.k === 'case' && pred.w.length === 1 && pred.w[0][1]?.k === 'lit' && pred.w[0][1].v === false && pred.e) {
      return pred.e;
    }
    return pred;
  };

  // Match `x` as `ref(col)` or `coalesce(ref(col), lit)`.
  const matchKeyForm = (x, allowedSet) => {
    if (x.k === 'ref' && allowedSet.has(x.col)) return { col: x.col, lit: null };
    if (x.k === 'pop' && x.op === 'coalesce' && x.a.length === 2
      && x.a[0]?.k === 'ref' && allowedSet.has(x.a[0].col) && x.a[1]?.k === 'lit') {
      return { col: x.a[0].col, lit: x.a[1] };
    }
    return null;
  };

  // Strip 1-row CROSS JOINs and ref-only projects from `L` to find its underlying row-multiset base `L_base`,
  // returning `{ base, colToBase }` where every `L` column from `L_base` maps to its `L_base` col.
  const rowMultisetBase = rel => {
    let cur = rel;
    const map = new Map(rel.cols.map(c => [c, c]));
    for (;;) {
      if (cur.k === 'window') { cur = cur.src; continue; }
      if (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
        const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
        for (const [k, v] of map) map.set(k, m.get(v) ?? null);
        cur = cur.src;
        continue;
      }
      if (cur.k === 'join' && cur.kind === 'cross' && isOneRow(cur.right)) {
        cur = cur.left;
        continue;
      }
      if (cur.k === 'join' && cur.kind === 'cross' && isOneRow(cur.left)) {
        cur = cur.right;
        continue;
      }
      break;
    }
    return { base: cur, map };
  };

  // Check if `K` is an unfiltered DAX `ALL(D[c])` superset (DISTINCT(D.c) ∪ σ_{EXISTS(orphan(fact, D))}(NULL))
  // covering every group key produced by `V` (`GROUP BY D.c` over `(fact | fact γ fk) ⟕ D`).
  const isAllDimSuperset = (kRel, kCol, vRel, vCol) => {
    // Trace V to an aggregate grouping solely on a 1-column dimension attribute `dLin` from `fact ⟕ D`.
    let vc = vCol, vn = vRel;
    for (;;) {
      if (vn.k === 'shared') { vc = vn.picks[vn.cols.indexOf(vc)]; vn = vn.def.rel; continue; }
      if (vn.k === 'project' && vn.items.every(i => i.expr.k === 'ref')) {
        const it = vn.items.find(x => x.col === vc);
        if (!it) return false;
        vc = it.expr.col; vn = vn.src; continue;
      }
      break;
    }
    if (vn.k !== 'aggregate' || vn.keys.length !== 1 || vn.keys[0].col !== vc || vn.keys[0].expr.k !== 'ref') return false;
    const dLin = vn.keys[0].expr.col.lineage;
    if (!dLin) return false;
    // Verify V's source joins `D` on a relationship from some fact table `factTable` -> `D`.
    if (vn.src.k !== 'join' || vn.src.kind !== 'left' || vn.src.right.k !== 'scan' || vn.src.right.table !== dLin.table) return false;
    const getFactTable = node => {
      if (node.k === 'scan') return node.table;
      if (node.k === 'select') return getFactTable(node.src);
      if (node.k === 'aggregate') return getFactTable(node.src);
      if (node.k === 'shared') return getFactTable(node.def.rel);
      return null;
    };
    const factTable = getFactTable(vn.src.left);
    if (!factTable) return false;

    // Trace K to `DISTINCT(UNION(DISTINCT(SCAN D [dLin]), SELECT(NULL, EXISTS(factTable ⟕ D WHERE d.pk IS NULL))))`.
    let kn = kRel, kc = kCol;
    for (;;) {
      if (kn.k === 'shared') { kc = kn.picks[kn.cols.indexOf(kc)]; kn = kn.def.rel; continue; }
      if (kn.k === 'distinct') { kn = kn.src; continue; }
      if (kn.k === 'project' && kn.items.every(i => i.expr.k === 'ref')) {
        const it = kn.items.find(x => x.col === kc);
        if (!it) return false;
        kc = it.expr.col; kn = kn.src; continue;
      }
      break;
    }
    if (kn.k !== 'union' || kn.srcs.length !== 2 || kn.cols.length !== 1) return false;
    let hasAllD = false, hasOrphan = false;
    for (let i = 0; i < 2; i++) {
      let arm = kn.srcs[i];
      let ac = kn.picks[i][0];
      while (arm.k === 'distinct' || (arm.k === 'project' && arm.items.every(x => x.expr.k === 'ref'))) {
        if (arm.k === 'project') ac = arm.items.find(x => x.col === ac)?.expr.col;
        arm = arm.src;
      }
      if (arm.k === 'shared') { ac = arm.picks[arm.cols.indexOf(ac)]; arm = arm.def.rel; }
      while (arm.k === 'distinct') arm = arm.src;
      if (arm.k === 'scan' && arm.table === dLin.table && ac?.lineage === dLin) {
        hasAllD = true;
      } else if (arm.k === 'select' && arm.src.k === 'values' && arm.src.rows.length === 1 && arm.src.rows[0][0]?.v === null) {
        const exs = existsOf(arm.pred);
        if (exs.some(ex => {
          if (ex.k !== 'select' || ex.src.k !== 'join' || ex.src.kind !== 'left') return false;
          return ex.src.left.k === 'scan' && ex.src.left.table === factTable
            && ex.src.right.k === 'scan' && ex.src.right.table === dLin.table
            && ex.pred.k === 'pop' && ex.pred.op === 'isnull';
        })) hasOrphan = true;
      }
    }
    return hasAllD && hasOrphan;
  };

  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };

  // Rewrite 1: Cumulative-by-measure LEFT JOIN -> `SUM(m) OVER (ORDER BY key DESC|ASC)`.
  const tryCumulative = r => {
    // `L ⟕_{outerM ≡ k} γ_{k; SUM(innerM)}(dom(k) ⋈_{keyInner >=|<= keyDom} innerRel)`
    if (r.k === 'join' && r.kind === 'left' && r.on?.k === 'pop' && r.on.op === 'key' && r.on.a.length === 2) {
      const { rel: R, colMap: rOutMap } = unwrapRefProject(r.right);
      if (R.k !== 'aggregate' || R.keys.length !== 1 || R.sets || R.aggs.length !== 1) return null;
      const rKey = R.keys[0], agg = R.aggs[0];
      if (rKey.expr.k !== 'ref' || agg.fn !== 'sum' || hasExtraExpr(agg) || agg.arg?.k !== 'ref') return null;
      const lSet = new Set(r.left.cols), rSet = new Set(r.right.cols);
      const [oa, ob] = r.on.a;
      if (oa?.k !== 'ref' || ob?.k !== 'ref') return null;
      const [outerM, rKeyOut] = lSet.has(oa.col) && rSet.has(ob.col) ? [oa.col, ob.col]
        : rSet.has(oa.col) && lSet.has(ob.col) ? [ob.col, oa.col] : [null, null];
      if (!outerM || rOutMap.get(rKeyOut) !== rKey.col) return null;
      if (R.src.k !== 'join' || R.src.kind !== 'inner' || !R.src.on) return null;
      const jL = R.src.left, jR = R.src.right;
      const jlSet = new Set(jL.cols), jrSet = new Set(jR.cols);
      const domCol = rKey.expr.col, innerM = agg.arg.col;
      let domRel, innerRel;
      if (jlSet.has(domCol) && jrSet.has(innerM)) { domRel = jL; innerRel = jR; }
      else if (jrSet.has(domCol) && jlSet.has(innerM)) { domRel = jR; innerRel = jL; }
      else return null;
      if (free(innerRel).size) return null;
      const cmp = unwrapNanGuard(R.src.on);
      if (cmp.k !== 'pop' || (cmp.op !== 'ge' && cmp.op !== 'le') || cmp.a.length !== 2) return null;
      const innerSet = new Set(innerRel.cols), domSet = new Set(domRel.cols);
      let lhs = matchKeyForm(cmp.a[0], innerSet), rhs = matchKeyForm(cmp.a[1], domSet), op = cmp.op;
      if (!lhs || !rhs) {
        lhs = matchKeyForm(cmp.a[1], innerSet);
        rhs = matchKeyForm(cmp.a[0], domSet);
        op = cmp.op === 'ge' ? 'le' : 'ge';
      }
      if (!lhs || !rhs || lhs.col !== innerM || rhs.col !== domCol) return null;
      if ((lhs.lit == null) !== (rhs.lit == null)) return null;
      if (lhs.lit && (lhs.lit.v !== rhs.lit.v || lhs.lit.t !== rhs.lit.t)) return null;

      // Verify `domRel` covers every value of `outerM` in `r.left` (either DISTINCT(outerM from L)
      // or DISTINCT(V.m UNION NULL) when `L_base` is `K ⟕ V`).
      const { base: lBase, map: lMap } = rowMultisetBase(r.left);
      const outerMInBase = lMap.get(outerM);
      if (!outerMInBase) return null;
      const cInner = canonExpanded(innerRel), cBase = canonExpanded(lBase);
      if (cInner.key !== cBase.key) return null;
      if (cInner.idxOf.get(innerM) !== cBase.idxOf.get(outerMInBase)) return null;
      if (!noNaNCol(outerM)) return null;

      const domCoversOuterM = () => {
        let d = domRel;
        while (d.k === 'distinct' || (d.k === 'project' && d.items.every(i => i.expr.k === 'ref'))) d = d.src;
        if (d.k === 'union' && d.srcs.length === 2 && d.cols.length === 1) {
          let hasNull = false, coversV = false;
          const bNode = unwrapRefProject(lBase).rel;
          const vCanon = bNode.k === 'join' && bNode.kind === 'left' ? canonExpanded(bNode.right) : null;
          const vIdx = vCanon?.idxOf.get(outerMInBase);
          for (let i = 0; i < 2; i++) {
            const arm = unwrapRefProject(d.srcs[i]).rel;
            if (arm.k === 'values' && arm.rows.length === 1 && arm.rows[0][0]?.v === null) hasNull = true;
            else if (vCanon && vIdx != null) {
              const cArm = canonExpanded(d.srcs[i]);
              if (cArm.key === vCanon.key && cArm.idxOf.get(d.picks[i][0]) === vIdx) coversV = true;
            }
          }
          if (hasNull && coversV) return true;
        }
        const cDom = canonExpanded(d);
        return cDom.key === cBase.key;
      };
      if (!domCoversOuterM()) return null;

      const desc = op === 'ge';
      const orderExpr = lhs.lit ? { k: 'pop', op: 'coalesce', a: [P.ref(outerM), lhs.lit], t: outerM.t } : P.ref(outerM);
      const aggOut = [...rOutMap.entries()].find(([, inner]) => inner === agg.col)?.[0];
      if (!aggOut) return null;
      const winCol = P.newCol(aggOut.name, aggOut.t);
      const winFn = {
        col: winCol,
        fn: 'sum',
        a: [P.ref(outerM)],
        order: [{ expr: orderExpr, desc, mode: 'term', blanks: desc ? 'last' : 'first', t: orderExpr.t }],
        t: winCol.t,
      };
      const winRel = { k: 'window', src: r.left, part: [], fns: [winFn], cols: [...r.left.cols, winCol] };
      const items = [
        ...r.left.cols.map(c => ({ col: c, expr: P.ref(c) })),
        ...r.right.cols.map(c => ({ col: c, expr: c === aggOut ? P.ref(winCol) : P.ref(outerM) })),
      ];
      return P.projectAs(winRel, items);
    }
    return null;
  };

  // Rewrite 2: Grand-total `CROSS JOIN (SELECT SUM(v.m) FROM V)` over `(K LEFT JOIN V ON V.k ≡ K.k)` -> `SUM(outerM) OVER ()`.
  const tryTotalWindow = r => {
    if (r.k !== 'join' || r.kind !== 'cross') return null;
    const { rel: T, colMap: tOutMap } = unwrapRefProject(r.right);
    if (T.k !== 'aggregate' || T.keys.length || T.sets || T.aggs.length !== 1) return null;
    const agg = T.aggs[0];
    if (agg.fn !== 'sum' || hasExtraExpr(agg) || agg.arg?.k !== 'ref') return null;
    const { rel: L, colMap: lOutMap } = unwrapRefProject(r.left);
    if (L.k !== 'join' || L.kind !== 'left' || !L.on || L.on.k !== 'pop' || (L.on.op !== 'key' && L.on.op !== 'eq')) return null;
    const K = L.left, V = L.right;
    const kSet = new Set(K.cols), vSet = new Set(V.cols);
    const [oa, ob] = L.on.a;
    if (oa?.k !== 'ref' || ob?.k !== 'ref') return null;
    const [kCol, vCol] = kSet.has(oa.col) && vSet.has(ob.col) ? [oa.col, ob.col]
      : vSet.has(oa.col) && kSet.has(ob.col) ? [ob.col, oa.col] : [null, null];
    if (!kCol || !uniqueOnCols(K, [kCol]) || !uniqueOnCols(V, [vCol])) return null;
    const cV = canonExpanded(V, canonMemo), cT = canonExpanded(T.src, canonMemo);
    if (cV.key !== cT.key) return null;
    const tIdx = cT.idxOf.get(agg.arg.col);
    const vMCol = [...cV.idxOf.entries()].find(([, j]) => j === tIdx)?.[0];
    if (!vMCol) return null;
    if (!isAllDimSuperset(K, kCol, V, vCol)) return null;
    // Map `vMCol` back to the column exposed by `r.left` (in case `r.left` wrapped `L` in a ref project).
    const lExposed = [...lOutMap.entries()].find(([, inner]) => inner === vMCol)?.[0];
    if (!lExposed) return null;
    const outCol = [...tOutMap.entries()].find(([, inner]) => inner === agg.col)?.[0];
    if (!outCol) return null;
    const winFn = { col: outCol, fn: 'sum', a: [P.ref(lExposed)], order: [], t: outCol.t };
    return { k: 'window', src: r.left, part: [], fns: [winFn], cols: [...r.left.cols, outCol] };
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);
    r = tryTotalWindow(r) ?? r;
    r = tryCumulative(r) ?? r;
    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

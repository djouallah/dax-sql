// Relational rollup & scan sharing pass (pure relational algebra, engine-neutral, Substrait-clean):
//   1. liftEqui: lifts closed equi-correlated 0-key aggregates and DISTINCTs into closed grouped
//      subtrees so `share` can deduplicate repeated correlated evaluations (e.g. repeated TOPN sums).
//   2. coalesceFilteredDistincts: merges >= 2 closed DISTINCT(key) scans over the same base join
//      that differ only by a literal equality filter on the same dimension column (or reuses an
//      existing unfiltered DISTINCT(key, filterCol)).
//   3. rollupFromFiner: rewrites coarser groupings / COUNT(DISTINCT) over a base relation to roll
//      up from an already-computed finer closed DISTINCT or GROUP BY over the same base relation
//      (or over row-preserving many-to-one LEFT JOINs, or reusing a pre-aggregated FK grouping).
//   4. dedupUnderInequalityDcount: inserts DISTINCT on narrow non-key fact scans feeding duplicate-
//      insensitive aggregates (COUNT(DISTINCT), MIN, MAX) under a correlated inequality filter.
import * as P from '../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, conjuncts, free, refsOf, subst, existsOf } from './decorrelate.js';
import { canon, text } from './fuse.js';
import { clone } from './clone.js';

const hasWork = r => r.k === 'join' || r.k === 'aggregate' || r.k === 'distinct' || r.k === 'window' || r.k === 'union' || kids(r).some(hasWork);
const hasExists = x => existsOf(x).length > 0;
const hasExtraExpr = a => Boolean(a.extra?.order?.length || a.extra?.delim || a.extra?.k);
const INEQ = new Set(['lt', 'le', 'gt', 'ge']);

function deepRefs(x, out = new Set()) {
  if (!x || typeof x !== 'object') return out;
  if (x.k === 'ref') { out.add(x.col); return out; }
  if (x.k === 'exists') {
    const walkRel = r => {
      if (!r || typeof r !== 'object') return;
      for (const s of scalarsOf(r)) deepRefs(s, out);
      kids(r).forEach(walkRel);
    };
    walkRel(x.rel);
    return out;
  }
  if (x.k === 'case') { x.w.forEach(([c, v]) => { deepRefs(c, out); deepRefs(v, out); }); deepRefs(x.e, out); return out; }
  if (Array.isArray(x.a)) x.a.forEach(y => deepRefs(y, out));
  return out;
}

function hasInequality(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'pop' && INEQ.has(x.op)) return true;
  if (x.k === 'case') return x.w.some(([c, v]) => hasInequality(c) || hasInequality(v)) || hasInequality(x.e);
  return Array.isArray(x.a) && x.a.some(hasInequality);
}

function isOneSideKey(col, model) {
  if (!col) return false;
  if (col.unique || col.table?.key === col) return true;
  return Boolean(model?.relationships.some(r => r.to === col && r.toCard === 'one'));
}

// Extract a scan + chain of many-to-one row-preserving LEFT JOINs on dimension keys.
// Returns { base: scanNode, joins: [{ right: scanNode, on: eqNode, fkCol, dimKeyCol }], cols: Map<col, lineage> }
// or null if not of that shape.
function starShape(r, model) {
  const joins = [];
  let cur = r;
  while (cur.k === 'join' && cur.kind === 'left' && cur.right.k === 'scan' && cur.on?.k === 'pop' && cur.on.op === 'eq') {
    const [a, b] = cur.on.a;
    if (a.k !== 'ref' || b.k !== 'ref') return null;
    const rightSet = new Set(cur.right.cols);
    const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
    const leftRef = dimRef === a ? b : a;
    if (!dimRef || rightSet.has(leftRef.col)) return null;
    if (!isOneSideKey(dimRef.col.lineage, model)) return null;
    joins.push({ right: cur.right, dimCol: dimRef.col, leftCol: leftRef.col });
    cur = cur.left;
  }
  if (cur.k !== 'scan') return null;
  joins.reverse();
  return { base: cur, joins };
}

// Canonical lineage signature for an expression reading columns of a starShape (each ref replaced
// by `table.col` lineage name). Returns null if any ref lacks lineage or reads an unmapped col.
function lineageExprKey(x) {
  if (!x || typeof x !== 'object') return String(x);
  switch (x.k) {
    case 'ref': return x.col.lineage ? `${x.col.lineage.table.name}.${x.col.lineage.name}` : null;
    case 'lit': return `L:${x.t}:${typeof x.v === 'bigint' ? `${x.v}n` : JSON.stringify(x.v)}`;
    case 'pop': {
      const as = x.a.map(lineageExprKey);
      if (as.some(v => v === null)) return null;
      return `P:${x.op}:${x.name ?? ''}:${x.to ?? ''}:${x.t}(${as.join(',')})`;
    }
    case 'case': {
      const ws = x.w.map(([c, v]) => { const ck = lineageExprKey(c), vk = lineageExprKey(v); return ck && vk ? `${ck}:${vk}` : null; });
      const ek = x.e ? lineageExprKey(x.e) : '';
      if (ws.some(v => v === null) || ek === null) return null;
      return `C:${x.t}(${ws.join(',')};${ek})`;
    }
  }
  return null;
}

// Match an equality conjunct `innerCol (key|eq) outerExpr` where innerCol belongs to `innerCols`
// and outerExpr references no column of `innerCols` and no EXISTS.
function matchOuterEq(c, innerCols) {
  if (c.k !== 'pop' || (c.op !== 'key' && c.op !== 'eq')) return null;
  const [l, r] = c.a;
  const isInner = e => e.k === 'ref' && innerCols.has(e.col);
  const isOuter = e => refsOf(e).size > 0 && [...refsOf(e)].every(col => !innerCols.has(col)) && !hasExists(e);
  if (isInner(l) && isOuter(r)) return { col: l.col, op: c.op, outer: r };
  if (isInner(r) && isOuter(l)) return { col: r.col, op: c.op, outer: l };
  return null;
}

// --- 0. Non-null predicate simplification (strip redundant COALESCE / IS NULL guards) -------

const NON_NULL_CALLS = new Set(['date_trunc_day', 'date_trunc_month', 'date_trunc_quarter', 'date_trunc_year']);
const STRICT_CMP = new Set(['eq', 'ne', 'lt', 'le', 'gt', 'ge']);

function simplifyNullGuards(root) {
  const isNonNull = (x, nnCols, projExprs, depth = 0) => {
    if (!x || typeof x !== 'object') return false;
    if (x.k === 'lit') return x.v !== null && x.v !== undefined;
    if (x.k === 'ref') {
      if (x.nn === true || x.col?.nn === true || nnCols.has(x.col)) return true;
      if (depth < 4 && projExprs.has(x.col)) return isNonNull(projExprs.get(x.col), nnCols, projExprs, depth + 1);
      return false;
    }
    if (x.k === 'pop') {
      if (x.op === 'coalesce') return x.a.some(y => isNonNull(y, nnCols, projExprs, depth + 1));
      if (x.op === 'call' && NON_NULL_CALLS.has(x.name)) return x.a.every(y => isNonNull(y, nnCols, projExprs, depth + 1));
    }
    return false;
  };
  const simp = (x, nnCols, projExprs) => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') {
      return { ...x, w: x.w.map(([c, v]) => [simp(c, nnCols, projExprs), simp(v, nnCols, projExprs)]), e: simp(x.e, nnCols, projExprs) };
    }
    if (x.k !== 'pop') return Array.isArray(x.a) ? { ...x, a: x.a.map(y => simp(y, nnCols, projExprs)) } : x;
    const a = x.a.map(y => simp(y, nnCols, projExprs));
    if (x.op === 'coalesce' && a.length >= 2 && a[0].t === x.t && isNonNull(a[0], nnCols, projExprs)) return a[0];
    // Only fold IS NULL(a) when `a` is intrinsically non-null (not via nnCols, which would
    // self-cancel the very `NOT (col IS NULL)` conjunct that proved `col` non-null).
    if (x.op === 'isnull' && a.length === 1 && isNonNull(a[0], new Set(), projExprs)) return P.FALSE;
    if (x.op === 'not' && a.length === 1 && a[0].k === 'lit') return a[0].v ? P.FALSE : P.TRUE;
    if (x.op === 'or') {
      if (a.some(y => y.k === 'lit' && y.v === true)) return P.TRUE;
      const kept = a.filter(y => !(y.k === 'lit' && y.v === false));
      if (!kept.length) return P.FALSE;
      if (kept.length === 1) return kept[0];
      return { ...x, a: kept };
    }
    if (x.op === 'and') {
      if (a.some(y => y.k === 'lit' && y.v === false)) return P.FALSE;
      const kept = a.filter(y => !(y.k === 'lit' && y.v === true));
      if (!kept.length) return P.TRUE;
      if (kept.length === 1) return kept[0];
      return { ...x, a: kept };
    }
    return { ...x, a };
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
    if (r.k === 'select') {
      const projExprs = r.src.k === 'project' ? new Map(r.src.items.map(i => [i.col, i.expr])) : new Map();
      const nnCols = new Set();
      for (const c of conjuncts(r.pred)) {
        if (c.k === 'pop' && c.op === 'not' && c.a[0]?.k === 'pop' && c.a[0].op === 'isnull' && c.a[0].a[0]?.k === 'ref') nnCols.add(c.a[0].a[0].col);
        else if (c.k === 'pop' && c.op === 'notnull' && c.a[0]?.k === 'ref') nnCols.add(c.a[0].col);
        else if (c.k === 'pop' && STRICT_CMP.has(c.op)) {
          if (c.a[0]?.k === 'ref') nnCols.add(c.a[0].col);
          if (c.a[1]?.k === 'ref') nnCols.add(c.a[1].col);
        }
      }
      const pred = simp(r.pred, nnCols, projExprs);
      return pred === r.pred ? r : { ...r, pred };
    }
    return mapScalars(r, walkScalar);
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 1. Lift closed equi-correlated 0-key aggregates and DISTINCTs -------------------------

function liftEqui(root) {
  const liftScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'pop' || x.k === 'op' || x.k === 'fn') return { ...x, a: x.a.map(liftScalar) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [liftScalar(c), liftScalar(v)]), e: liftScalar(x.e) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, liftScalar);

    // Case 1a: γ [] aggs (σ_{eqs ∧ closed} src) where src is closed and hasWork(src).
    if (r.k === 'aggregate' && !r.keys.length && r.src.k === 'select') {
      const src = r.src.src;
      if (!free(src).size && hasWork(src)) {
        const innerCols = new Set(src.cols);
        const eqs = [], closed = [], other = [];
        for (const c of conjuncts(r.src.pred)) {
          const m = matchOuterEq(c, innerCols);
          if (m) eqs.push(m);
          else if ([...refsOf(c)].every(col => innerCols.has(col)) && !hasExists(c)) closed.push(c);
          else other.push(c);
        }
        const hasMax = r.aggs.some(a => a.fn === 'max');
        const rollableAgg = a => !hasExtraExpr(a)
          && (a.fn === 'sum' || a.fn === 'min' || a.fn === 'max' || (a.fn === 'count_distinct' && hasMax))
          && (!a.arg || [...refsOf(a.arg)].every(col => innerCols.has(col)) && !hasExists(a.arg));
        if (eqs.length && !other.length && r.aggs.length && r.aggs.every(rollableAgg)) {
          // Deduplicate eq keys on the same inner column.
          // Note: do NOT filter innerSrc with `e.col IS NOT NULL` for `op === 'eq'` — outerCond's
          // `P.eq(key, outer)` already rejects NULL keys, and keeping the inner grouping unfiltered
          // lets sibling queries (e.g. DISTINCTCOUNT) reuse it as a complete distinct provider.
          const keyMap = new Map(); // src col -> key spec
          const innerKeys = [];
          const innerPreds = [...closed];
          for (const e of eqs) {
            if (!keyMap.has(e.col)) {
              const gcol = P.newCol(e.col.name, e.col.t, { lineage: e.col.lineage, table: e.col.table, nn: e.col.nn });
              keyMap.set(e.col, gcol);
              innerKeys.push({ col: gcol, expr: P.ref(e.col) });
            }
          }
          const innerSrc = innerPreds.length ? P.select(src, P.and(innerPreds)) : src;
          const innerAggs = [], outerAggs = [];
          for (const a of r.aggs) {
            const ic = P.newCol(a.col.name, a.col.t, { nn: a.col.nn });
            innerAggs.push({ col: ic, fn: a.fn, arg: a.arg, extra: a.extra });
            // grouped is keyed by every column equated in outerCond, so P.select(grouped, outerCond)
            // yields 0 or 1 row: MAX(ic) returns NULL on 0 rows and bit-identical ic on 1 row
            // (avoiding double-rounding exact float sums through DECIMAL(38,15)).
            outerAggs.push({ col: a.col, fn: 'max', arg: P.ref(ic), extra: {} });
          }
          const grouped = { k: 'aggregate', src: innerSrc, keys: innerKeys, aggs: innerAggs, cols: [...innerKeys.map(k => k.col), ...innerAggs.map(a => a.col)] };
          const outerCond = P.and(eqs.map(e => (e.op === 'key' ? P.key : P.eq)(P.ref(keyMap.get(e.col)), e.outer)));
          return { k: 'aggregate', src: P.select(grouped, outerCond), keys: [], aggs: outerAggs, cols: outerAggs.map(a => a.col) };
        }
      }
    }

    // Case 1b: δ Distinct (π items (σ_{eqs ∧ closed} src)) where src is closed and hasWork(src).
    if (r.k === 'distinct' && r.src.k === 'project' && r.src.src.k === 'select') {
      const proj = r.src, sel = proj.src, src = sel.src;
      if (!free(src).size && hasWork(src)) {
        const innerCols = new Set(src.cols);
        const eqs = [], closed = [], other = [];
        for (const c of conjuncts(sel.pred)) {
          const m = matchOuterEq(c, innerCols);
          if (m) eqs.push(m);
          else if ([...refsOf(c)].every(col => innerCols.has(col)) && !hasExists(c)) closed.push(c);
          else other.push(c);
        }
        const itemsClean = proj.items.every(i => [...refsOf(i.expr)].every(col => innerCols.has(col)) && !hasExists(i.expr));
        if (eqs.length && !other.length && itemsClean) {
          const innerPreds = [...closed];
          const innerItems = proj.items.map(i => ({
            col: P.newCol(i.col.name, i.col.t, { lineage: i.col.lineage, table: i.col.table, nn: i.col.nn }),
            expr: i.expr,
            origCol: i.col,
          }));
          const eqCols = new Map();
          for (const e of eqs) {
            if (e.op === 'eq') innerPreds.push(P.notNull(P.ref(e.col)));
            if (!eqCols.has(e.col)) {
              // Reuse an existing projected item if it already outputs e.col directly.
              const existing = innerItems.find(it => it.expr.k === 'ref' && it.expr.col === e.col);
              if (existing) eqCols.set(e.col, existing.col);
              else {
                const ec = P.newCol(e.col.name, e.col.t, { lineage: e.col.lineage, table: e.col.table, nn: e.col.nn });
                eqCols.set(e.col, ec);
                innerItems.push({ col: ec, expr: P.ref(e.col), origCol: null });
              }
            }
          }
          const innerSrc = innerPreds.length ? P.select(src, P.and(innerPreds)) : src;
          const closedProj = P.projectAs(innerSrc, innerItems.map(i => ({ col: i.col, expr: i.expr })));
          const closedDist = P.distinct(closedProj);
          const outerCond = P.and(eqs.map(e => (e.op === 'key' ? P.key : P.eq)(P.ref(eqCols.get(e.col)), e.outer)));
          return P.projectAs(P.select(closedDist, outerCond), innerItems.filter(i => i.origCol).map(i => ({ col: i.origCol, expr: P.ref(i.col) })));
        }
      }
    }

    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 1b. Functional-dependency join deferral -----------------------------------------------
// Push GROUP BY / DISTINCT below a many-to-one LEFT JOIN `L ⟕_{fk = d.pk} D` whenever `fk` is
// already among the grouping/distinct keys and no aggregate reads `D`: `fk` functionally
// determines every column of `D`, so grouping/deduplicating `L` first is exact for every
// aggregate (including COUNT(DISTINCT)) and reduces the join from |L| rows to |distinct fk| rows.

function extractJoinChain(r) {
  const steps = [];
  let cur = r;
  while (cur.k === 'join' && (cur.kind === 'left' || cur.kind === 'inner')) {
    steps.push({ kind: cur.kind, right: cur.right, on: cur.on });
    cur = cur.left;
  }
  steps.reverse();
  return { base: cur, steps };
}

function buildJoinChain(base, steps, skipIdx) {
  let cur = base;
  for (let i = 0; i < steps.length; i++) {
    if (i === skipIdx) continue;
    cur = P.join(steps[i].kind, cur, steps[i].right, steps[i].on);
  }
  return cur;
}

function matchFdStep(step, leftCols, model) {
  if (step.kind !== 'left' || step.right.k !== 'scan' || step.on?.k !== 'pop' || step.on.op !== 'eq') return null;
  const [a, b] = step.on.a;
  if (a.k !== 'ref' || b.k !== 'ref') return null;
  const rightSet = new Set(step.right.cols);
  const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
  const fkRef = dimRef === a ? b : a;
  if (!dimRef || !leftCols.has(fkRef.col)) return null;
  if (!isOneSideKey(dimRef.col.lineage, model)) return null;
  return { fkCol: fkRef.col, dimCol: dimRef.col, rightSet };
}

function aggRefs(a) {
  const out = new Set();
  if (a.arg) deepRefs(a.arg, out);
  if (a.extra?.delim) deepRefs(a.extra.delim, out);
  if (a.extra?.k) deepRefs(a.extra.k, out);
  if (a.extra?.order) for (const o of a.extra.order) deepRefs(o.expr, out);
  return out;
}

function deferFdJoins(root, model) {
  if (!model) return root;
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
        if (!usedByLaterJoin && !usedByAgg && fkKey && deferredKeys.length) {
          // Every non-D ref inside a deferred key must be exposed by a direct-ref kept key.
          const directKept = new Map();
          for (const k of keptKeys) if (k.expr.k === 'ref') directKept.set(k.expr.col, k);
          const allMapped = deferredKeys.every(k => [...deepRefs(k.expr)].every(c => rightSet.has(c) || directKept.has(c)));
          if (allMapped) {
            const innerSrc = buildJoinChain(base, steps, i);
            const freshMap = new Map();
            const innerKeys = keptKeys.map(k => {
              const fc = P.newCol(k.col.name, k.col.t, { lineage: k.col.lineage, table: k.col.table, nn: k.col.nn });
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

// --- 1c. Merge closed DISTINCT(K) + closed GROUP BY K' ⊆ K; MIN/MAX(expr) over same base ---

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

function mergeDistinctAndMinMax(root, model) {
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
  if (src.k === 'join' && src.kind === 'inner' && src.right.k === 'scan' && src.on) {
    const rightSet = new Set(src.right.cols);
    const joinEqs = [], litEqs = [], rest = [];
    for (const c of conjuncts(src.on)) {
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
      if (isOneSideKey(dimRef.col.lineage, model)) {
        // Equivalent to LEFT JOIN + WHERE filterCol = lit (since non-null lit rejects NULLs).
        base = P.join('left', src.left, src.right, joinEqs[0]);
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

function coalesceFilteredDistincts(root, model) {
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

// Extract a closed `δ Distinct(π items (src))` OR `γ_{K; ...}(src)` provider's column mapping.
// Both produce rows distinct on their projected / grouping columns!
function distinctProvider(r) {
  if (free(r).size) return null;
  if (r.k === 'distinct' && r.src.k === 'project' && hasWork(r.src.src)) {
    const items = r.src.items;
    if (!items.length || !items.every(i => i.expr.k === 'ref')) return null;
    const src = r.src.src;
    const csrc = canon(src, true);
    const idxs = items.map(i => csrc.cols.indexOf(i.expr.col));
    if (idxs.some(i => i < 0)) return null;
    return { node: r, src, csrc, idxs, cols: items.map(i => i.col) };
  }
  if (r.k === 'aggregate' && r.keys.length && hasWork(r.src)) {
    if (!r.keys.every(k => k.expr.k === 'ref')) return null;
    const src = r.src;
    const csrc = canon(src, true);
    const idxs = r.keys.map(k => csrc.cols.indexOf(k.expr.col));
    if (idxs.some(i => i < 0)) return null;
    return { node: r, src, csrc, idxs, cols: r.keys.map(k => k.col) };
  }
  return null;
}

// Match a closed single-table FK pre-aggregation `γ by factFk; SUM(expr) (scan(fact))` (e.g. 50).
function fkSumProvider(r) {
  if (r.k !== 'aggregate' || r.keys.length !== 1 || r.aggs.length !== 1 || free(r).size) return null;
  if (r.src.k !== 'scan' || r.keys[0].expr.k !== 'ref' || r.aggs[0].fn !== 'sum' || !r.aggs[0].arg || hasExtraExpr(r.aggs[0])) return null;
  const fkLin = r.keys[0].expr.col.lineage;
  const argKey = lineageExprKey(r.aggs[0].arg);
  if (!fkLin || !argKey) return null;
  return { node: r, table: r.src.table, fkLin, argKey, keyCol: r.keys[0].col, sumCol: r.aggs[0].col };
}

// Match a closed star-grouped SUM `γ by K; SUM(expr) (starShape(fact, ...dims))` (e.g. 45).
function starSumProvider(r, model) {
  if (r.k !== 'aggregate' || !r.keys.length || r.aggs.length !== 1 || free(r).size) return null;
  if (r.aggs[0].fn !== 'sum' || !r.aggs[0].arg || hasExtraExpr(r.aggs[0])) return null;
  const star = starShape(r.src, model);
  if (!star) return null;
  const keySigs = r.keys.map(k => lineageExprKey(k.expr));
  const argKey = lineageExprKey(r.aggs[0].arg);
  if (keySigs.some(s => !s) || !argKey) return null;
  return { node: r, table: star.base.table, keySigs, argKey, keyCols: r.keys.map(k => k.col), sumCol: r.aggs[0].col };
}

// Match a coarser star SUM (possibly pre-aggregated by belowJoins on an FK, like 45's TotalSales):
//   γ by G; SUM(inner_sum) (join('left', γ by fk; SUM(expr) (scan(fact)), scan(dim)))
//   or γ by G; SUM(expr) (starShape(fact, ...dims))
function matchCoarseStarSum(r, model) {
  if (r.k !== 'aggregate' || !r.keys.length || r.aggs.length !== 1 || r.aggs[0].fn !== 'sum' || !r.aggs[0].arg || hasExtraExpr(r.aggs[0])) return null;
  // Direct star shape.
  const direct = starShape(r.src, model);
  if (direct) {
    const keySigs = r.keys.map(k => lineageExprKey(k.expr));
    const argKey = lineageExprKey(r.aggs[0].arg);
    if (keySigs.every(Boolean) && argKey) return { table: direct.base.table, keySigs, argKey };
  }
  // Pre-aggregated by belowJoins: `γ by G; SUM(inner.sum)` over `(γ by fk; SUM(expr) (scan(fact))) ⟕ dim`.
  if (r.aggs[0].arg.k === 'ref' && r.src.k === 'join' && r.src.kind === 'left' && r.src.right.k === 'scan' && r.src.left.k === 'aggregate') {
    const inner = r.src.left;
    if (inner.src.k === 'scan' && inner.aggs.length === 1 && inner.aggs[0].fn === 'sum' && !hasExtraExpr(inner.aggs[0]) && inner.aggs[0].col === r.aggs[0].arg.col && inner.aggs[0].arg) {
      const keySigs = r.keys.map(k => lineageExprKey(k.expr));
      const argKey = lineageExprKey(inner.aggs[0].arg);
      if (keySigs.every(Boolean) && argKey) return { table: inner.src.table, keySigs, argKey };
    }
  }
  return null;
}

// Check if an expression is `CASE WHEN col IS NULL THEN 1 ELSE 0 END` for column `target`.
function isNullFlagExpr(x, target) {
  if (!x || x.k !== 'case' || x.w.length !== 1) return false;
  const [[cond, thenV]] = x.w;
  return cond.k === 'pop' && cond.op === 'isnull' && cond.a[0].k === 'ref' && cond.a[0].col === target
    && thenV.k === 'lit' && thenV.v === 1 && x.e?.k === 'lit' && x.e.v === 0;
}

function rollupFromFiner(root, model) {
  const distProviders = [];
  const fkProviders = [];
  const fkDistinctProviders = [];
  const distScanProviders = [];
  const starProviders = [];

  const scanExpr = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { collect(x.rel); return; }
    if (x.k === 'case') { x.w.forEach(([c, v]) => { scanExpr(c); scanExpr(v); }); scanExpr(x.e); return; }
    if (Array.isArray(x.a)) x.a.forEach(scanExpr);
  };
  const collect = r => {
    if (!r || typeof r !== 'object') return;
    const dp = distinctProvider(r);
    if (dp) distProviders.push(dp);
    const fp = fkSumProvider(r);
    if (fp) fkProviders.push(fp);
    // Any closed single-key GROUP BY over an unfiltered scan(T) is a complete DISTINCT(fk) provider.
    if (r.k === 'aggregate' && r.keys.length === 1 && r.src.k === 'scan' && !free(r).size
      && r.keys[0].expr.k === 'ref' && r.keys[0].expr.col.lineage) {
      fkDistinctProviders.push({ node: r, table: r.src.table, fkLin: r.keys[0].expr.col.lineage, keyCol: r.keys[0].col });
    }
    // Any closed DISTINCT over a non-unique scan(T, C) (no PK/unique col of T) can serve duplicate-insensitive aggs.
    if (r.k === 'distinct' && !free(r).size) {
      const isUniqueCol = (t, c) => Boolean(c.lineage && (c.lineage.unique || t.key === c.lineage));
      if (r.src.k === 'scan' && r.cols.every(c => c.lineage) && !r.cols.some(c => isUniqueCol(r.src.table, c))) {
        distScanProviders.push({ node: r, table: r.src.table, lins: new Map(r.cols.map((c, i) => [c.lineage, i])) });
      } else if (r.src.k === 'project' && r.src.src.k === 'scan'
        && r.src.items.every(i => i.expr.k === 'ref' && i.expr.col.lineage)
        && !r.src.items.some(i => isUniqueCol(r.src.src.table, i.expr.col))) {
        distScanProviders.push({ node: r, table: r.src.src.table, lins: new Map(r.src.items.map((it, i) => [it.expr.col.lineage, i])) });
      }
    }
    const sp = starSumProvider(r, model);
    if (sp) starProviders.push(sp);
    scalarsOf(r).forEach(scanExpr);
    kids(r).forEach(collect);
  };
  for (const d of root.defs ?? []) collect(d.rel);
  collect(root.src);

  if (!distProviders.length && !fkProviders.length && !fkDistinctProviders.length && !distScanProviders.length && !starProviders.length) return root;

  // Index distinct providers by base canonical key.
  const distByBase = new Map();
  for (const dp of distProviders) {
    const list = distByBase.get(dp.csrc.key) ?? [];
    list.push(dp);
    distByBase.set(dp.csrc.key, list);
  }

  // Track which exact provider nodes must not rewrite themselves.
  const providerNodes = new Set([
    ...distProviders.map(p => p.node),
    ...fkProviders.map(p => p.node),
    ...fkDistinctProviders.map(p => p.node),
    ...distScanProviders.map(p => p.node),
    ...starProviders.map(p => p.node),
  ]);

  const containsNode = (r, target) => {
    if (!r || typeof r !== 'object') return false;
    if (r === target) return true;
    return kids(r).some(k => containsNode(k, target));
  };

  // Replace scan(T, C') inside a duplicate-insensitive aggregate's source with a closed DISTINCT(scan(T, C))
  // whenever C covers C' (e.g. Orders reusing OpenOrders' DISTINCT(OrderKey, OrderDate, DeliveryDate)).
  const tryReuseDistScan = r => {
    if (!distScanProviders.length || r.k !== 'aggregate' || !r.aggs.length || providerNodes.has(r)) return null;
    if (!r.aggs.every(a => DUP_INSENSITIVE.has(a.fn) && !hasExtraExpr(a))) return null;
    let changed = false;
    const swapScan = n => {
      if (n.k === 'scan' && n.cols.every(c => c.lineage)) {
        const dp = distScanProviders.find(p => p.table === n.table && !containsNode(r, p.node) && n.cols.every(c => p.lins.has(c.lineage)));
        if (dp) {
          const copy = clone(dp.node).rel;
          changed = true;
          return P.projectAs(copy, n.cols.map(c => ({ col: c, expr: P.ref(copy.cols[dp.lins.get(c.lineage)]) })));
        }
        return n;
      }
      if (n.k === 'join' || n.k === 'select' || n.k === 'project') return mapKids(n, swapScan);
      return n;
    };
    const newSrc = swapScan(r.src);
    return changed ? { ...r, src: newSrc } : null;
  };

  const rewriteScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'pop' || x.k === 'op' || x.k === 'fn') return { ...x, a: x.a.map(rewriteScalar) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [rewriteScalar(c), rewriteScalar(v)]), e: rewriteScalar(x.e) };
    return x;
  };

  // Try rewriting a single-fact star join `Sales ⟕ Dim` (optionally filtered by σ referencing only
  // factFk and Dim columns) to use a closed fkSumProvider `F = γ by factFk; SUM(expr) (Sales)`.
  const tryFkReuse = r => {
    if ((!fkProviders.length && !fkDistinctProviders.length) || r.k !== 'aggregate' || !r.keys.length || providerNodes.has(r)) return null;
    let sel = null, joinRel = r.src;
    if (joinRel.k === 'select') { sel = joinRel; joinRel = joinRel.src; }
    if (joinRel.k !== 'join' || joinRel.kind !== 'left' || joinRel.left.k !== 'scan' || joinRel.right.k !== 'scan') return null;
    if (joinRel.on?.k !== 'pop' || joinRel.on.op !== 'eq') return null;
    const factScan = joinRel.left, dimScan = joinRel.right;
    const [ja, jb] = joinRel.on.a;
    if (ja.k !== 'ref' || jb.k !== 'ref') return null;
    const factSet = new Set(factScan.cols), dimSet = new Set(dimScan.cols);
    const fkRef = factSet.has(ja.col) ? ja : factSet.has(jb.col) ? jb : null;
    const dimKeyRef = fkRef === ja ? jb : ja;
    if (!fkRef || !dimSet.has(dimKeyRef.col) || !isOneSideKey(dimKeyRef.col.lineage, model)) return null;

    // Keys must reference only dimScan or fkRef.col; filter (if any) must reference only dimScan or fkRef.col (not other fact cols).
    const otherFactCols = new Set(factScan.cols.filter(c => c !== fkRef.col));
    if (r.keys.some(k => [...deepRefs(k.expr)].some(c => otherFactCols.has(c)))) return null;
    if (sel && [...deepRefs(sel.pred)].some(c => otherFactCols.has(c))) return null;

    // Try fkSumProvider first (supports SUM + COUNT(DISTINCT fk) + MAX(isNull(fk))),
    // then fkDistinctProvider (supports COUNT(DISTINCT fk) + MAX(isNull(fk))).
    for (const fp of fkProviders) {
      if (fp.table !== factScan.table || fp.fkLin !== fkRef.col.lineage) continue;
      const okAggs = r.aggs.every(a => !hasExtraExpr(a) && (
        (a.fn === 'count_distinct' && a.arg?.k === 'ref' && a.arg.col === fkRef.col)
        || (a.fn === 'max' && isNullFlagExpr(a.arg, fkRef.col))
        || (a.fn === 'sum' && a.arg && lineageExprKey(a.arg) === fp.argKey)));
      if (!okAggs) continue;

      const fcopy = clone(fp.node);
      const newFk = fcopy.map.get(fp.keyCol);
      const newSum = fcopy.map.get(fp.sumCol);
      const colMap = new Map([[fkRef.col, newFk]]);
      const newOn = subst(joinRel.on, colMap);
      let newSrc = P.join('left', fcopy.rel, dimScan, newOn);
      if (sel) newSrc = P.select(newSrc, subst(sel.pred, colMap));
      const newKeys = r.keys.map(k => ({ ...k, expr: subst(k.expr, colMap) }));
      const newAggs = r.aggs.map(a => {
        if (a.fn === 'count_distinct') return { ...a, fn: 'count_values', arg: P.ref(newFk) };
        if (a.fn === 'max') return { ...a, arg: subst(a.arg, colMap) };
        return { ...a, arg: P.ref(newSum) };
      });
      return { ...r, src: newSrc, keys: newKeys, aggs: newAggs };
    }
    for (const fp of fkDistinctProviders) {
      if (fp.table !== factScan.table || fp.fkLin !== fkRef.col.lineage || containsNode(r, fp.node)) continue;
      const okAggs = r.aggs.every(a => !hasExtraExpr(a) && (
        (a.fn === 'count_distinct' && a.arg?.k === 'ref' && a.arg.col === fkRef.col)
        || (a.fn === 'max' && isNullFlagExpr(a.arg, fkRef.col))));
      if (!okAggs) continue;

      const fcopy = clone(fp.node);
      const newFk = fcopy.map.get(fp.keyCol);
      const colMap = new Map([[fkRef.col, newFk]]);
      const newOn = subst(joinRel.on, colMap);
      let newSrc = P.join('left', fcopy.rel, dimScan, newOn);
      if (sel) newSrc = P.select(newSrc, subst(sel.pred, colMap));
      const newKeys = r.keys.map(k => ({ ...k, expr: subst(k.expr, colMap) }));
      const newAggs = r.aggs.map(a => (a.fn === 'count_distinct'
        ? { ...a, fn: 'count_values', arg: P.ref(newFk) }
        : { ...a, arg: subst(a.arg, colMap) }));
      return { ...r, src: newSrc, keys: newKeys, aggs: newAggs };
    }
    return null;
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, rewriteScalar);

    // 3a: Roll up `γ by G; COUNT(DISTINCT c), [MAX(isNull(c))] (src)` from a closed `δ Distinct(G ∪ {c})` or `γ_{G ∪ {c}}`.
    // Also handles extra row-preserving many-to-one LEFT JOINs in `src` (e.g. `(sales ⟕ customer) ⟕ date`
    // rolling up from `GROUP BY CustomerKey, Year (sales ⟕ date)` joined to `customer`).
    if (r.k === 'aggregate' && r.keys.length && r.aggs.length && !providerNodes.has(r) && distProviders.length) {
      const cd = r.aggs.find(a => a.fn === 'count_distinct' && a.arg?.k === 'ref' && !hasExtraExpr(a));
      if (cd && r.keys.every(k => k.expr.k === 'ref') && r.aggs.every(a => !hasExtraExpr(a) && (
        (a.fn === 'count_distinct' && a.arg?.k === 'ref' && a.arg.col === cd.arg.col)
        || (a.fn === 'max' && isNullFlagExpr(a.arg, cd.arg.col))))) {
        const csrc = canon(r.src, true);
        const candidates = distByBase.get(csrc.key);
        if (candidates) {
          const gIdxs = r.keys.map(k => csrc.cols.indexOf(k.expr.col));
          const cIdx = csrc.cols.indexOf(cd.arg.col);
          if (cIdx >= 0 && gIdxs.every(i => i >= 0)) {
            const wantSet = new Set([...gIdxs, cIdx]);
            for (const dp of candidates) {
              if (containsNode(r, dp.node)) continue;
              if (dp.idxs.length !== wantSet.size || !dp.idxs.every(i => wantSet.has(i))) continue;
              const copy = clone(dp.node);
              const byIdx = new Map(dp.idxs.map((idx, pos) => [idx, copy.map.get(dp.cols[pos])]));
              const newC = byIdx.get(cIdx);
              const newKeys = r.keys.map((k, i) => ({ ...k, expr: P.ref(byIdx.get(gIdxs[i])) }));
              const newAggs = r.aggs.map(a => {
                if (a.fn === 'count_distinct') return { ...a, fn: 'count_values', arg: P.ref(newC) };
                return { ...a, arg: subst(a.arg, new Map([[cd.arg.col, newC]])) };
              });
              return { ...r, src: copy.rel, keys: newKeys, aggs: newAggs };
            }
          }
        }
        // Star-join variant: `r.src` is a chain of many-to-one LEFT JOINs `fact ⟕ D1 ⟕ D2 ...`,
        // and a closed provider covers `fact ⟕ D_sub` by lineage with all fact/D_sub cols needed
        // for `cd.arg.col`, keys, and join FKs to the remaining `extraDims` (e.g. 08 Active Customers).
        const star = starShape(r.src, model);
        if (star && star.joins.length >= 1 && cd.arg.col.lineage) {
          const keyLins = r.keys.map(k => k.expr.col.lineage);
          if (keyLins.every(Boolean)) {
            for (const dp of distProviders) {
              if (containsNode(r, dp.node)) continue;
              const dpStar = starShape(dp.src, model);
              if (!dpStar || dpStar.base.table !== star.base.table || !dpStar.joins.length || dpStar.joins.length > star.joins.length) continue;
              // Match every join of dpStar to a join of star (same dim table + fk/dimKey lineages).
              const matchedIdx = new Set();
              let ok = true;
              for (const dj of dpStar.joins) {
                const idx = star.joins.findIndex((sj, si) => !matchedIdx.has(si)
                  && sj.right.table === dj.right.table
                  && sj.leftCol.lineage === dj.leftCol.lineage
                  && sj.dimCol.lineage === dj.dimCol.lineage);
                if (idx < 0) { ok = false; break; }
                matchedIdx.add(idx);
              }
              if (!ok) continue;
              // Check dp outputs all lineages needed: cd.arg.col, keys from dpStar, and join FKs to extraDims.
              const dpLinPos = new Map();
              for (let pos = 0; pos < dp.cols.length; pos++) {
                const lin = dp.cols[pos].lineage ?? dp.csrc.cols[dp.idxs[pos]]?.lineage;
                if (lin) dpLinPos.set(lin, pos);
              }
              if (!dpLinPos.has(cd.arg.col.lineage)) continue;
              const extraJoins = star.joins.filter((_, si) => !matchedIdx.has(si));
              const extraTables = new Set(extraJoins.map(j => j.right.table));
              const needsFromDp = new Set([cd.arg.col.lineage]);
              for (const ej of extraJoins) {
                if (!ej.leftCol.lineage || extraTables.has(ej.leftCol.lineage.table)) { ok = false; break; }
                needsFromDp.add(ej.leftCol.lineage);
              }
              for (const kl of keyLins) if (!extraTables.has(kl.table)) needsFromDp.add(kl);
              if (!ok || ![...needsFromDp].every(l => dpLinPos.has(l))) continue;
              // Rebuild: `dp ⟕ extraJoins`, keeping exact count_distinct / count_values semantics.
              // If dp keys contain ONLY `needsFromDp` (and every extraDim is functionally determined by its FK in dp),
              // `cd.arg.col` is unique per group iff dp has no extra keys outside `G ∪ {c}`.
              const keyLinSet = new Set(keyLins);
              const exactDistinct = dpLinPos.size === needsFromDp.size
                && extraJoins.every(ej => ej.leftCol.lineage === cd.arg.col.lineage || keyLinSet.has(ej.leftCol.lineage));
              const copy = clone(dp.node);
              const colForLin = l => copy.map.get(dp.cols[dpLinPos.get(l)]);
              let cur = copy.rel;
              const colMap = new Map();
              for (const ej of extraJoins) {
                const fkOut = colForLin(ej.leftCol.lineage);
                cur = P.join('left', cur, ej.right, P.eq(P.ref(fkOut), P.ref(ej.dimCol)));
              }
              const newC = colForLin(cd.arg.col.lineage);
              colMap.set(cd.arg.col, newC);
              const newKeys = r.keys.map((k, i) => ({
                ...k,
                expr: extraTables.has(keyLins[i].table) ? k.expr : P.ref(colForLin(keyLins[i])),
              }));
              const newAggs = r.aggs.map(a => {
                if (a.fn === 'count_distinct') return { ...a, fn: exactDistinct ? 'count_values' : 'count_distinct', arg: P.ref(newC) };
                return { ...a, arg: subst(a.arg, colMap) };
              });
              return { ...r, src: cur, keys: newKeys, aggs: newAggs };
            }
          }
        }
      }
    }

    // 3b: Reuse a pre-aggregated FK SUM or FK grouping `γ by fk (Sales)` for `Sales ⟕ Dim` groupings (50, 23).
    const fkRewritten = tryFkReuse(r);
    if (fkRewritten) return fkRewritten;

    // 3b2: Reuse a closed DISTINCT(scan(T, C)) scan under duplicate-insensitive aggregates (06).
    const dsRewritten = tryReuseDistScan(r);
    if (dsRewritten) return dsRewritten;

    // 3c: Roll up a coarser star SUM `γ by G; SUM(expr)` from a finer closed `γ by K_F; SUM(expr)` (45).
    if (r.k === 'aggregate' && starProviders.length && !providerNodes.has(r)) {
      const coarse = matchCoarseStarSum(r, model);
      if (coarse) {
        for (const sp of starProviders) {
          if (sp.table !== coarse.table || sp.argKey !== coarse.argKey) continue;
          if (sp.keySigs.length <= coarse.keySigs.length) continue;
          const pos = coarse.keySigs.map(s => sp.keySigs.indexOf(s));
          if (pos.some(i => i < 0)) continue;
          const copy = clone(sp.node);
          const newKeys = r.keys.map((k, i) => ({ ...k, expr: P.ref(copy.map.get(sp.keyCols[pos[i]])) }));
          const newAggs = [{ ...r.aggs[0], arg: P.ref(copy.map.get(sp.sumCol)) }];
          return { ...r, src: copy.rel, keys: newKeys, aggs: newAggs };
        }
      }
    }

    return r;
  };

  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 4. Pre-deduplicate narrow fact scans under COUNT(DISTINCT) + inequality filter (06) ---

const DUP_INSENSITIVE = new Set(['count_distinct', 'min', 'max']);

function dedupUnderInequalityDcount(root) {
  const rewriteScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'pop' || x.k === 'op' || x.k === 'fn') return { ...x, a: x.a.map(rewriteScalar) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [rewriteScalar(c), rewriteScalar(v)]), e: rewriteScalar(x.e) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, rewriteScalar);
    if (r.k === 'aggregate' && r.aggs.length && r.aggs.some(a => a.fn === 'count_distinct')
      && r.aggs.every(a => DUP_INSENSITIVE.has(a.fn))
      && r.src.k === 'select' && hasInequality(r.src.pred)
      && r.src.src.k === 'apply' && r.src.src.left.k === 'scan') {
      const scan = r.src.src.left;
      const hasUnique = scan.cols.some(c => c.lineage && (c.lineage.unique || scan.table.key === c.lineage));
      if (!hasUnique && scan.cols.length <= 4) {
        const dedup = P.distinct(scan);
        const app = { ...r.src.src, left: dedup };
        return { ...r, src: { ...r.src, src: app } };
      }
    }
    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

export function rollup(root, options = {}) {
  const model = options?.model ?? null;
  let r = simplifyNullGuards(root);
  r = liftEqui(r);
  r = deferFdJoins(r, model);
  r = dedupUnderInequalityDcount(r);
  r = mergeDistinctAndMinMax(r, model);
  r = coalesceFilteredDistincts(r, model);
  r = rollupFromFiner(r, model);
  return r;
}

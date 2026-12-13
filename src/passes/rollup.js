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

// Push `SELECT DISTINCT fk FROM base` below a many-to-one LEFT JOIN chain when the aggregate
// only computes `COUNT(DISTINCT fk)` (+ optional `MAX(isNull(fk))`) and reads no other column of
// `base`: every distinct `fk` matches at most one dimension row, so `COUNT(DISTINCT fk)` over 10M
// joined rows becomes plain `COUNT(fk)` over 100K distinct keys (100% exact with orphans & NULLs).
// Runs AFTER `rollupFromFiner` so an existing `GROUP BY fk` provider still wins (1 scan vs 2).
function pushDistinctFkBelowJoin(root, model) {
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

// --- 1c. Merge closed DISTINCT(K) + closed GROUP BY K' ⊆ K; MIN/MAX(expr) over same base ---

// Strip redundant identity self-join on a dimension's unique PK (`(L ⋈_{d1.pk = fk} σ?(D)) ⋈_{d1.pk = d2.pk} D`
// where d2 only outputs d2.pk) and redundant `d1.pk IS NOT NULL` under `INNER JOIN ON d1.pk = fk`.
function stripIdentityDimJoin(r, model) {
  if (!model) return r;
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const nonNullFromDimScan = (rel, col) => {
    if (rel.k === 'join' && rel.kind === 'inner' && rel.on?.k === 'pop' && rel.on.op === 'eq') {
      const [a, b] = rel.on.a;
      if ((a.k === 'ref' && a.col === col) || (b.k === 'ref' && b.col === col)) {
        const rightScan = rel.right.k === 'scan' ? rel.right : rel.right.k === 'select' && rel.right.src.k === 'scan' ? rel.right.src : null;
        if (rightScan && rightScan.cols.includes(col)) return true;
        if (rel.left.k === 'scan' && rel.left.cols.includes(col)) return true;
      }
      return nonNullFromDimScan(rel.left, col) || nonNullFromDimScan(rel.right, col);
    }
    return false;
  };
  const R = node => {
    let cur = mapScalars(mapKids(node, R), walkScalar);
    // Drop redundant `d.pk IS NOT NULL` filter on the right of `INNER JOIN ON d.pk = fk`.
    if (cur.k === 'join' && cur.kind === 'inner' && cur.on?.k === 'pop' && cur.on.op === 'eq'
      && cur.right.k === 'select' && cur.right.src.k === 'scan'
      && cur.right.pred.k === 'pop' && cur.right.pred.op === 'notnull' && cur.right.pred.a[0]?.k === 'ref') {
      const nnCol = cur.right.pred.a[0].col;
      const [a, b] = cur.on.a;
      if ((a.k === 'ref' && a.col === nnCol) || (b.k === 'ref' && b.col === nnCol)) {
        cur = P.join('inner', cur.left, cur.right.src, cur.on);
      }
    }
    // Drop redundant `INNER JOIN scan(D) d2 ON d1.pk = d2.pk` when d1 is already non-null from scan(D).
    if (cur.k === 'join' && cur.kind === 'inner' && cur.right.k === 'scan' && cur.right.cols.length === 1
      && cur.on?.k === 'pop' && cur.on.op === 'eq') {
      const d2 = cur.right.cols[0];
      const [a, b] = cur.on.a;
      const d1 = a.k === 'ref' && b.k === 'ref' ? (a.col === d2 ? b.col : b.col === d2 ? a.col : null) : null;
      if (d1 && d1.lineage && d1.lineage === d2.lineage && isOneSideKey(d2.lineage, model) && nonNullFromDimScan(cur.left, d1)) {
        cur = P.projectAs(cur.left, [
          ...cur.left.cols.map(c => ({ col: c, expr: P.ref(c) })),
          { col: d2, expr: P.ref(d1) },
        ]);
      }
    }
    // Push ref-only project over a join inside aggregate directly through so matchBinaryScanJoin
    // sees the bare join (only local refs in cur.src.src.cols, never outer correlated columns).
    if (cur.k === 'aggregate' && !cur.sets && cur.src.k === 'project' && cur.src.src.k === 'join'
      && cur.src.items.every(i => i.expr.k === 'ref' && cur.src.src.cols.includes(i.expr.col))) {
      const pMap = new Map(cur.src.items.map(i => [i.col, i.expr.col]));
      if (cur.keys.every(k => [...deepRefs(k.expr)].every(c => pMap.has(c)))
        && cur.aggs.every(a => !hasExtraExpr(a) && [...aggRefs(a)].every(c => pMap.has(c)))) {
        cur = {
          ...cur,
          src: cur.src.src,
          keys: cur.keys.map(k => ({ ...k, expr: subst(k.expr, pMap) })),
          aggs: cur.aggs.map(a => ({ ...a, arg: a.arg && subst(a.arg, pMap) })),
        };
      }
    }
    return cur;
  };
  for (const d of r.defs ?? []) d.rel = R(d.rel);
  return { ...r, src: R(r.src) };
}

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

const joinEdgeSig = (leftCol, dimCol) => (leftCol?.lineage && dimCol?.lineage
  ? `${leftCol.lineage.table.name}.${leftCol.lineage.name}=${dimCol.lineage.table.name}.${dimCol.lineage.name}` : null);

// Match a closed star-grouped SUM `γ by K; SUM(expr) (starShape(fact, ...dims))` (e.g. 45).
function starSumProvider(r, model) {
  if (r.k !== 'aggregate' || !r.keys.length || r.aggs.length !== 1 || free(r).size) return null;
  if (r.aggs[0].fn !== 'sum' || !r.aggs[0].arg || hasExtraExpr(r.aggs[0])) return null;
  const star = starShape(r.src, model);
  if (!star) return null;
  const keySigs = r.keys.map(k => lineageExprKey(k.expr));
  const argKey = lineageExprKey(r.aggs[0].arg);
  const edges = star.joins.map(j => joinEdgeSig(j.leftCol, j.dimCol));
  if (keySigs.some(s => !s) || !argKey || edges.some(e => !e)) return null;
  return { node: r, table: star.base.table, keySigs, argKey, joinSigs: new Set(edges), keyCols: r.keys.map(k => k.col), sumCol: r.aggs[0].col };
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
    const edges = direct.joins.map(j => joinEdgeSig(j.leftCol, j.dimCol));
    if (keySigs.every(Boolean) && argKey && edges.every(Boolean)) return { table: direct.base.table, keySigs, argKey, joinSigs: new Set(edges) };
  }
  // Pre-aggregated by belowJoins: `γ by G; SUM(inner.sum)` over `(γ by fk; SUM(expr) (scan(fact))) ⟕ dim`.
  if (r.aggs[0].arg.k === 'ref' && r.src.k === 'join' && r.src.kind === 'left' && r.src.right.k === 'scan' && r.src.left.k === 'aggregate'
    && r.src.on?.k === 'pop' && r.src.on.op === 'eq' && r.src.on.a[0]?.k === 'ref' && r.src.on.a[1]?.k === 'ref') {
    const inner = r.src.left;
    const rightSet = new Set(r.src.right.cols);
    const [a, b] = r.src.on.a;
    const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
    const fkRef = dimRef === a ? b : a;
    const edge = dimRef && fkRef ? joinEdgeSig(fkRef.col, dimRef.col) : null;
    if (edge && inner.src.k === 'scan' && inner.aggs.length === 1 && inner.aggs[0].fn === 'sum' && !hasExtraExpr(inner.aggs[0]) && inner.aggs[0].col === r.aggs[0].arg.col && inner.aggs[0].arg) {
      const keySigs = r.keys.map(k => lineageExprKey(k.expr));
      const argKey = lineageExprKey(inner.aggs[0].arg);
      if (keySigs.every(Boolean) && argKey) return { table: inner.src.table, keySigs, argKey, joinSigs: new Set([edge]) };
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
              if (dp.idxs.length !== wantSet.size || new Set(dp.idxs).size !== wantSet.size || !dp.idxs.every(i => wantSet.has(i))) continue;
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
          if (![...coarse.joinSigs].every(e => sp.joinSigs.has(e))) continue;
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
  const canDedup = scan => scan.k === 'scan'
    && !scan.cols.some(c => c.lineage && (c.lineage.unique || scan.table.key === c.lineage))
    && scan.cols.length <= 4;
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
      && r.aggs.every(a => DUP_INSENSITIVE.has(a.fn))) {
      // Correlated form: σ_{ineq}(scan ×ᴬ outer)
      if (r.src.k === 'select' && hasInequality(r.src.pred) && r.src.src.k === 'apply' && canDedup(r.src.src.left)) {
        const dedup = P.distinct(r.src.src.left);
        return { ...r, src: { ...r.src, src: { ...r.src.src, left: dedup } } };
      }
      // Unnested form: σ_{ineq}(π?(L × scan)) or L ⋈_{ineq} scan (or scan on left).
      if (r.src.k === 'select' && hasInequality(r.src.pred)) {
        const unwrapProj = n => (n.k === 'project' && n.items.every(i => i.expr.k === 'ref') ? { proj: n, join: n.src } : { proj: null, join: n });
        const { proj, join: j } = unwrapProj(r.src.src);
        if (j.k === 'join' && (j.kind === 'cross' || j.kind === 'inner')) {
          let nj = null;
          if (canDedup(j.right)) nj = { ...j, right: P.distinct(j.right) };
          else if (canDedup(j.left)) nj = { ...j, left: P.distinct(j.left) };
          if (nj) {
            const inner = proj ? { ...proj, src: nj } : nj;
            return { ...r, src: { ...r.src, src: inner } };
          }
        }
      }
      if (r.src.k === 'join' && r.src.kind === 'inner' && r.src.on && hasInequality(r.src.on)) {
        const j = r.src;
        if (canDedup(j.right)) return { ...r, src: { ...j, right: P.distinct(j.right) } };
        if (canDedup(j.left)) return { ...r, src: { ...j, left: P.distinct(j.left) } };
      }
    }
    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 4c. Exact K1/K2 interval-bucket decomposition for inequality COUNT(DISTINCT k) (06) ---
// For `γ by G; COUNT(DISTINCT k) [, MAX(isNull(k))] (L ⋈_{ineq(attrs, L)} D)` where D = δ(scan(T, [k, attrs...]))
// and `ineq` reads only `attrs` and `L` (never `k`):
// Partition k into strictly disjoint K1 (keys appearing with exactly 1 attr-tuple in D, k NOT NULL)
// and K2 (keys with >1 attr-tuples in D, plus NULL).
//   - K1 is pre-aggregated by `attrs` (`COUNT(*) -> cnt`), collapsing 4.3M orders into ~30K (od, dd) pairs!
//   - K2 is filtered via semi-join on `k` (0 rows when k functionally determines attrs; exact otherwise).
// Total distinct count per group G = SUM(cnt over K1) + COUNT(DISTINCT k over K2) + MAX(isNull over K2),
// returning NULL iff neither K1 nor K2 has any matching row (matching DAX's exact blank semantics).
function splitInequalityDcount(root) {
  const rewriteScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [rewriteScalar(c), rewriteScalar(v)]), e: rewriteScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(rewriteScalar) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, rewriteScalar);
    if (r.k !== 'aggregate' || !r.keys.length || !r.aggs.length || free(r).size) return r;
    const cd = r.aggs.find(a => a.fn === 'count_distinct' && a.arg?.k === 'ref' && !hasExtraExpr(a));
    if (!cd) return r;
    const kCol = cd.arg.col;
    const nf = r.aggs.find(a => a.fn === 'max' && isNullFlagExpr(a.arg, kCol) && !hasExtraExpr(a));
    if (r.aggs.length !== (nf ? 2 : 1)) return r;
    // Match `select(π?(join('cross'|'inner', L, D)), pred)` or `join('inner', L, D, on)` with inequality.
    let L = null, D = null, cond = null, keyExprs = r.keys, effK = kCol;
    if (r.src.k === 'select' && hasInequality(r.src.pred)) {
      let mid = r.src.src, pMap = null;
      if (mid.k === 'project' && mid.items.every(i => i.expr.k === 'ref')) {
        pMap = new Map(mid.items.map(i => [i.col, i.expr.col]));
        mid = mid.src;
      }
      if (mid.k === 'join' && (mid.kind === 'cross' || mid.kind === 'inner')) {
        const pred = pMap ? subst(r.src.pred, pMap) : r.src.pred;
        cond = mid.on ? P.and([mid.on, pred]) : pred;
        if (pMap) {
          keyExprs = r.keys.map(k => ({ ...k, expr: subst(k.expr, pMap) }));
          effK = pMap.get(kCol) ?? kCol;
        }
        if (mid.right.k === 'distinct' && mid.right.src.k === 'scan') { L = mid.left; D = mid.right; }
        else if (mid.left.k === 'distinct' && mid.left.src.k === 'scan') { L = mid.right; D = mid.left; }
      }
    } else if (r.src.k === 'join' && r.src.kind === 'inner' && r.src.on && hasInequality(r.src.on)) {
      const j = r.src;
      cond = j.on;
      if (j.right.k === 'distinct' && j.right.src.k === 'scan') { L = j.left; D = j.right; }
      else if (j.left.k === 'distinct' && j.left.src.k === 'scan') { L = j.right; D = j.left; }
    }
    if (!L || !D || !cond || hasExists(cond)) return r;
    if (!D.cols.includes(effK) || D.cols.length < 2 || D.cols.length > 4) return r;
    // Only keys from L, and condition must NOT reference effK (so predicate depends solely on attrs + L).
    const lSet = new Set(L.cols);
    if (!keyExprs.every(k => [...refsOf(k.expr)].every(c => lSet.has(c)))) return r;
    const condRefs = refsOf(cond);
    if (condRefs.has(effK)) return r;
    const attrs = D.cols.filter(c => c !== effK);
    if (!attrs.some(c => condRefs.has(c))) return r;
    // Every attribute type must support MIN (not string/bool/variant, e.g. date/datetime/int/double/decimal).
    if (!attrs.every(c => c.t === 'date' || c.t === 'datetime' || c.t === 'int' || c.t === 'double' || c.t === 'decimal')) return r;

    // 1. Per-key cardinality over D: `G_k = γ by k; COUNT(*) -> n, MIN(a1), MIN(a2)... (D)`
    const dForGk = clone(D);
    const gkKey = P.newCol(effK.name, effK.t, { lineage: effK.lineage });
    const gkN = P.newCol('_n', 'int', { nn: true });
    const gkAttrs = attrs.map(a => P.newCol(a.name, a.t, { lineage: a.lineage }));
    const gk = P.aggregate(
      dForGk.rel,
      [{ col: gkKey, expr: P.ref(dForGk.map.get(effK)) }],
      [
        { col: gkN, fn: 'count_star', arg: null, extra: {} },
        ...attrs.map((a, i) => ({ col: gkAttrs[i], fn: 'min', arg: P.ref(dForGk.map.get(a)), extra: { t: a.t } })),
      ],
    );

    // 2. K1 buckets: `B1 = γ by attrs; COUNT(*) -> cnt (σ (n = 1 ∧ k IS NOT NULL) (G_k))`
    const onePred = P.and([P.eq(P.ref(gkN), { k: 'lit', v: 1, t: 'int', nn: true }), P.notNull(P.ref(gkKey))]);
    const b1Keys = gkAttrs.map((a, i) => ({ col: P.newCol(attrs[i].name, attrs[i].t, { lineage: attrs[i].lineage }), expr: P.ref(a) }));
    const b1Cnt = P.newCol('_cnt', 'int', { nn: true });
    const b1 = P.aggregate(P.select(gk, onePred), b1Keys, [{ col: b1Cnt, fn: 'count_star', arg: null, extra: {} }]);

    // 3. K2 rows (multi-interval keys or NULL keys): `D2 = D ⋈_{k ≡ gk.k} σ(n > 1 ∨ k IS NULL)(G_k)`
    const gk2 = clone(gk);
    const gk2Key = gk2.map.get(gkKey), gk2N = gk2.map.get(gkN);
    const multiKeys = P.project(
      P.select(gk2.rel, P.or([P.cmp('gt', P.ref(gk2N), { k: 'lit', v: 1, t: 'int', nn: true }), P.isNull(P.ref(gk2Key))])),
      [{ name: 'mk', expr: P.ref(gk2Key), t: effK.t }],
    );
    const d2 = clone(D);
    const d2K = d2.map.get(effK);
    const multiRows = P.join('inner', d2.rel, multiKeys, P.key(P.ref(d2K), P.ref(multiKeys.cols[0])));

    // 4. Combine K1 buckets + K2 rows into a single UNION ALL and join ONCE against L, so L
    //    (which may contain expensive orphan checks on non-materializing engines) is evaluated once.
    const zero = { k: 'lit', v: 0, t: 'int', nn: true };
    const one = { k: 'lit', v: 1, t: 'int', nn: true };
    const u1 = P.project(b1, [
      ...b1Keys.map((bk, i) => ({ name: attrs[i].name, expr: P.ref(bk.col), t: attrs[i].t, lineage: attrs[i].lineage })),
      { name: '_w', expr: P.ref(b1Cnt), t: 'int', nn: true },
      { name: '_mk', expr: { k: 'lit', v: null, t: effK.t }, t: effK.t },
      { name: '_nl', expr: zero, t: 'int', nn: true },
    ]);
    const u2 = P.project(multiRows, [
      ...attrs.map(a => ({ name: a.name, expr: P.ref(d2.map.get(a)), t: a.t, lineage: a.lineage })),
      { name: '_w', expr: zero, t: 'int', nn: true },
      { name: '_mk', expr: P.ref(d2K), t: effK.t },
      { name: '_nl', expr: { k: 'case', w: [[P.isNull(P.ref(d2K)), one]], e: zero, t: 'int', nn: true }, t: 'int', nn: true },
    ]);
    const combined = P.union([u1, u2]);
    const uMap = new Map();
    attrs.forEach((a, i) => uMap.set(a, combined.cols[i]));
    const uW = combined.cols[attrs.length];
    const uMk = combined.cols[attrs.length + 1];
    const uNl = combined.cols[attrs.length + 2];

    const j = P.join('inner', L, combined, subst(cond, uMap));
    const gKeys = keyExprs.map(k => ({ col: P.newCol(k.col.name, k.col.t, { lineage: k.col.lineage }), expr: k.expr }));
    const s1Col = P.newCol('_s1', 'int');
    const s2Col = P.newCol('_s2', 'int');
    const m2Col = P.newCol('_m2', 'int');
    const g = P.aggregate(j, gKeys, [
      { col: s1Col, fn: 'sum', arg: P.ref(uW), extra: { t: 'int' } },
      { col: s2Col, fn: 'count_distinct', arg: P.ref(uMk), extra: {} },
      ...(nf ? [{ col: m2Col, fn: 'max', arg: P.ref(uNl), extra: { t: 'int' } }] : []),
    ]);
    const totalCd = { k: 'pop', op: 'add', a: [P.coalesce(P.ref(s1Col), zero), P.ref(s2Col)], t: 'int', nn: true };
    const outItems = [
      ...r.keys.map((k, i) => ({ col: k.col, expr: P.ref(gKeys[i].col) })),
      ...r.aggs.map(a => (a === cd ? { col: a.col, expr: totalCd } : { col: a.col, expr: P.ref(m2Col) })),
    ];
    return P.projectAs(g, outItems);
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 4b. Simplify range semi-/anti-joins over unique-keyed functional maps (07, 08) --------
// When unnesting `EXISTS (SELECT 1 FROM R WHERE R.k ≡ L.k ∧ cmp(R.bound, L.t))` (or NOT EXISTS)
// after `rangeDistinct` reduced R to a 1-row-per-key aggregate `γ by k; MIN/MAX(...) → bound`,
// unnest still materializes `M = δ(π(R ⋈_{cmp} T))` (~|R| × |T| rows) and joins M back to L.
// Whenever R is unique on k and T provably covers L's values of t, rewrite directly to:
//   semi-join  (L ⋈ M)                 -> L ⋈_{L.k ≡ R.k ∧ cmp(R.bound, L.t)} R
//   anti-join  (σ ¬(rows>0)(L ⟕ γ(M))) -> σ ¬COALESCE(_hit IS NOT NULL ∧ cmp(R.bound, L.t), FALSE)(L ⟕_{L.k ≡ R.k} (R, 1 AS _hit))

function uniqueOnKey(r, keyCol, model) {
  let cur = r, col = keyCol;
  for (;;) {
    if (cur.k === 'aggregate') return cur.keys.length === 1 && cur.keys[0].col === col;
    if (cur.k === 'shared') {
      const idx = cur.cols.indexOf(col);
      if (idx < 0) return false;
      col = cur.picks[idx];
      cur = cur.def.rel;
      continue;
    }
    if (cur.k === 'project') {
      const it = cur.items.find(i => i.col === col);
      if (!it || it.expr.k !== 'ref') return false;
      col = it.expr.col;
      cur = cur.src;
      continue;
    }
    if (cur.k === 'join' && cur.kind === 'left' && cur.right.k === 'scan' && cur.on?.k === 'pop' && cur.on.op === 'eq' && cur.left.cols.includes(col)) {
      const [a, b] = cur.on.a;
      const rightSet = new Set(cur.right.cols);
      if (a.k === 'ref' && b.k === 'ref') {
        const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
        if (dimRef && isOneSideKey(dimRef.col.lineage, model)) { cur = cur.left; continue; }
      }
    }
    return false;
  }
}

// Collect the canonical definition keys that produce `col` inside `rel` (tracking shared defs and
// LEFT JOINs to shared defs) so we can prove `T` covers every value `L` can hold for `lCols`.
function defSourcesOf(rel, targetCols) {
  const found = new Set();
  const walk = (r, want) => {
    if (!r || !want.size) return;
    if (r.k === 'shared') {
      if (r.cols.some(c => want.has(c))) {
        found.add(canon(r.def.rel, true).key);
        // Also record defs inside r.def.rel producing the picked columns (e.g. V2 = V1_keys ⟕ V1).
        const subWant = new Set();
        r.cols.forEach((c, i) => { if (want.has(c)) subWant.add(r.picks[i]); });
        walk(r.def.rel, subWant);
      }
      return;
    }
    if (r.k === 'project') {
      const next = new Set();
      for (const it of r.items) if (want.has(it.col)) for (const c of refsOf(it.expr)) next.add(c);
      walk(r.src, next);
      return;
    }
    if (r.k === 'distinct' || r.k === 'select') { walk(r.src, want); return; }
    if (r.k === 'join') {
      const lw = new Set([...want].filter(c => r.left.cols.includes(c)));
      const rw = new Set([...want].filter(c => r.right.cols.includes(c)));
      walk(r.left, lw);
      walk(r.right, rw);
    }
  };
  walk(rel, new Set(targetCols));
  return found;
}

function coversDomain(T, tCols, L, lCols) {
  const lDefs = defSourcesOf(L, lCols);
  if (!lDefs.size) return false;
  // Unwrap self-join `T1 ⋈_{a ≡ b} T2` over the same def (08 Returning's V4 ⋈ V4).
  const unwrapSelfJoin = x => {
    let cur = x;
    while (cur.k === 'distinct' || (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref'))) cur = cur.src;
    if (cur.k === 'join' && cur.kind === 'inner') {
      let l = cur.left, r = cur.right;
      while (l.k === 'project' && l.items.every(i => i.expr.k === 'ref')) l = l.src;
      while (r.k === 'project' && r.items.every(i => i.expr.k === 'ref')) r = r.src;
      if (l.k === 'shared' && r.k === 'shared' && canon(l.def.rel, true).key === canon(r.def.rel, true).key) return l;
    }
    return cur;
  };
  // Case 1: T is `shared(d)` (or self-join / ref-only project/distinct over it) and L gets `lCols` from the same def.
  const cur = unwrapSelfJoin(T);
  if (cur.k === 'shared' && lDefs.has(canon(cur.def.rel, true).key)) return true;
  // Case 2: T is `union([branch1, Values({NULL})])` (single col), where branch1 reads a def in `lDefs`.
  if (tCols.length === 1 && cur.k === 'union' && cur.srcs.length === 2) {
    const isNullVal = s => s.k === 'values' && s.rows.length === 1 && s.rows[0].length === 1 && s.rows[0][0].k === 'lit' && s.rows[0][0].v === null;
    const other = isNullVal(cur.srcs[0]) ? cur.srcs[1] : isNullVal(cur.srcs[1]) ? cur.srcs[0] : null;
    if (other) {
      let o = other;
      while (o.k === 'distinct' || (o.k === 'project' && o.items.every(i => i.expr.k === 'ref'))) o = o.src;
      if (o.k === 'shared') {
        const k = canon(o.def.rel, true).key;
        if (lDefs.has(k)) return true;
        // Unwrap single-projection defs like V3 = π min (V1).
        let inner = o.def.rel;
        while (inner.k === 'project' && inner.items.every(i => i.expr.k === 'ref')) inner = inner.src;
        if (inner.k === 'shared' && lDefs.has(canon(inner.def.rel, true).key)) return true;
      }
    }
  }
  return false;
}

// Unpack M = δ(π [...](R ⋈_{rangeOn} T)) (peeling nested δ / ref-only π wrappers).
function matchRangeMap(node, model) {
  let cur = node;
  const colToInner = new Map(node.cols.map(c => [c, c]));
  let sawDistinct = false;
  for (;;) {
    if (cur.k === 'distinct') { sawDistinct = true; cur = cur.src; continue; }
    if (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
      const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
      for (const [k, v] of colToInner) if (m.has(v)) colToInner.set(k, m.get(v));
      cur = cur.src;
      continue;
    }
    break;
  }
  if (!sawDistinct || cur.k !== 'join' || cur.kind !== 'inner' || !cur.on || hasExists(cur.on)) return null;
  if (!hasInequality(cur.on)) return null;
  // Determine which side is R (unique on a projected key col) and which side is T.
  for (const [Rside, Tside] of [[cur.left, cur.right], [cur.right, cur.left]]) {
    const rSet = new Set(Rside.cols), tSet = new Set(Tside.cols);
    const outR = [], outT = [];
    for (const [outCol, srcCol] of colToInner) {
      if (rSet.has(srcCol)) outR.push({ outCol, srcCol });
      else if (tSet.has(srcCol)) outT.push({ outCol, srcCol });
      else return null;
    }
    if (!outR.length || !outT.length) continue;
    const keyOut = outR.find(x => uniqueOnKey(Rside, x.srcCol, model));
    if (!keyOut) continue;
    // Every T column read in cur.on must be exposed via outT (or equated via key() inside Tside,
    // e.g. T1 ⋈_{t1 ≡ t2} T2, or a T-side column equated to an R-side column in cur.on that is in outR).
    const exposedT = new Map(outT.map(x => [x.srcCol, x.outCol]));
    const tEquiv = new Map(); // internal T col -> exposed T col (or exposed R col via cur.on)
    if (Tside.k === 'join' && Tside.kind === 'inner' && Tside.on) {
      for (const c of conjuncts(Tside.on)) {
        if (c.k === 'pop' && (c.op === 'key' || c.op === 'eq') && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
          const [a, b] = c.a;
          if (exposedT.has(a.col) && !exposedT.has(b.col)) tEquiv.set(b.col, a.col);
          else if (exposedT.has(b.col) && !exposedT.has(a.col)) tEquiv.set(a.col, b.col);
        }
      }
    }
    // Also check if cur.on has `T.c ≡ R.c'` where R.c' is exposed in outR (e.g. 08 Returning's V4.Continent ≡ Customer.Continent).
    const rToT = new Map();
    const outRSet = new Set(outR.map(x => x.srcCol));
    for (const c of conjuncts(cur.on)) {
      if (c.k === 'pop' && c.op === 'key' && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
        const [a, b] = c.a;
        if (tSet.has(a.col) && !exposedT.has(a.col) && outRSet.has(b.col)) rToT.set(a.col, b.col);
        else if (tSet.has(b.col) && !exposedT.has(b.col) && outRSet.has(a.col)) rToT.set(b.col, a.col);
      }
    }
    const onRefs = [...refsOf(cur.on)];
    if (!onRefs.every(c => rSet.has(c) || exposedT.has(c) || tEquiv.has(c) || rToT.has(c))) continue;
    // Strip redundant `T.c ≡ R.c'` conjuncts that are satisfied automatically when T covers R.c' (matched to L),
    // and substitute internal T aliases via tEquiv.
    const keptConds = conjuncts(cur.on).filter(c => {
      if (c.k === 'pop' && c.op === 'key' && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
        const [a, b] = c.a;
        if (rToT.get(a.col) === b.col || rToT.get(b.col) === a.col) return false;
      }
      return true;
    });
    if (!keptConds.length) continue;
    const normOn = tEquiv.size ? subst(P.and(keptConds), tEquiv) : P.and(keptConds);
    return { Rside, Tside, on: normOn, keyOut, outR, outT, exposedT };
  }
  return null;
}

function simplifyFunctionalRangeJoin(root, model) {
  if (!model) return root;
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const parseKeyMatch = (on, lCols, rCols) => {
    const lSet = new Set(lCols), rSet = new Set(rCols);
    const map = new Map(); // rCol -> { lCol, op }
    for (const c of conjuncts(on)) {
      if (c.k !== 'pop' || (c.op !== 'key' && c.op !== 'eq') || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') return null;
      const [a, b] = c.a;
      if (lSet.has(a.col) && rSet.has(b.col)) map.set(b.col, { lCol: a.col, op: c.op });
      else if (rSet.has(a.col) && lSet.has(b.col)) map.set(a.col, { lCol: b.col, op: c.op });
      else return null;
    }
    return map;
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);

    // Case A (Semi-join / Returning): `L ⋈_{on} M` where M = δ(π(R ⋈_{range} T)).
    if (r.k === 'join' && r.kind === 'inner' && r.on) {
      const m = matchRangeMap(r.right, model);
      if (m) {
        const match = parseKeyMatch(r.on, r.left.cols, r.right.cols);
        if (match && match.size === r.right.cols.length) {
          const tCols = m.outT.map(x => x.srcCol);
          const lTCols = m.outT.map(x => match.get(x.outCol)?.lCol);
          if (lTCols.every(Boolean) && coversDomain(m.Tside, tCols, r.left, lTCols)) {
            const tToL = new Map(m.outT.map(x => [x.srcCol, match.get(x.outCol).lCol]));
            const subRange = subst(m.on, tToL);
            const rEqs = m.outR.map(x => {
              const { lCol, op } = match.get(x.outCol);
              return (op === 'eq' ? P.eq : P.key)(P.ref(lCol), P.ref(x.srcCol));
            });
            const joined = P.join('inner', r.left, m.Rside, P.and([...rEqs, subRange]));
            // Expose the exact columns r originally exposed (r.left.cols + r.right.cols) so parent refs stay valid.
            const outItems = [
              ...r.left.cols.map(c => ({ col: c, expr: P.ref(c) })),
              ...r.right.cols.map(c => {
                const ro = m.outR.find(x => x.outCol === c);
                if (ro) return { col: c, expr: P.ref(ro.srcCol) };
                return { col: c, expr: P.ref(match.get(c).lCol) };
              }),
            ];
            return P.projectAs(joined, outItems);
          }
        }
      }
    }

    // Case B (Anti-join / New): `σ ¬(rows > 0) (π [..., rows = COALESCE(cnt, 0)] (L ⟕_{on} γ_{keys; COUNT(*) → cnt}(M)))`
    if (r.k === 'select' && r.pred.k === 'pop' && r.pred.op === 'not'
      && r.pred.a[0]?.k === 'pop' && r.pred.a[0].op === 'gt'
      && r.pred.a[0].a[0]?.k === 'ref' && r.pred.a[0].a[1]?.k === 'lit' && r.pred.a[0].a[1].v === 0
      && r.src.k === 'project' && r.src.src.k === 'join' && r.src.src.kind === 'left') {
      const rowsCol = r.pred.a[0].a[0].col;
      const proj = r.src, j = proj.src, agg = j.right;
      const rowsItem = proj.items.find(i => i.col === rowsCol);
      if (agg.k === 'aggregate' && agg.aggs.length === 1 && agg.aggs[0].fn === 'count_star'
        && rowsItem?.expr.k === 'pop' && rowsItem.expr.op === 'coalesce'
        && rowsItem.expr.a[0]?.k === 'ref' && rowsItem.expr.a[0].col === agg.aggs[0].col
        && rowsItem.expr.a[1]?.k === 'lit' && rowsItem.expr.a[1].v === 0
        && agg.keys.every(k => k.expr.k === 'ref')
        && proj.items.every(i => i === rowsItem || (i.expr.k === 'ref' && j.left.cols.includes(i.expr.col)))) {
        const m = matchRangeMap(agg.src, model);
        if (m) {
          const match = parseKeyMatch(j.on, j.left.cols, agg.keys.map(k => k.col));
          if (match && match.size === agg.keys.length && agg.keys.length === agg.src.cols.length) {
            // Map agg key col -> M outCol -> match in L.
            const mToL = new Map();
            for (const k of agg.keys) mToL.set(k.expr.col, match.get(k.col));
            const tCols = m.outT.map(x => x.srcCol);
            const lTCols = m.outT.map(x => mToL.get(x.outCol)?.lCol);
            if (lTCols.every(Boolean) && coversDomain(m.Tside, tCols, j.left, lTCols)) {
              const tToL = new Map(m.outT.map(x => [x.srcCol, mToL.get(x.outCol).lCol]));
              const subRange = subst(m.on, tToL);
              const hitCol = P.newCol('_hit', 'int', { nn: true });
              const rWithHit = P.projectAs(m.Rside, [
                ...m.Rside.cols.map(c => ({ col: c, expr: P.ref(c) })),
                { col: hitCol, expr: { k: 'lit', v: 1, t: 'int', nn: true } },
              ]);
              const rEqs = m.outR.map(x => {
                const { lCol, op } = mToL.get(x.outCol);
                return (op === 'eq' ? P.eq : P.key)(P.ref(lCol), P.ref(x.srcCol));
              });
              const lj = P.join('left', j.left, rWithHit, P.and(rEqs));
              const matched = P.and([P.notNull(P.ref(hitCol)), subRange]);
              const filtered = P.select(lj, P.not(P.coalesce(matched, P.FALSE)));
              const outItems = proj.items.map(i => (i === rowsItem
                ? { col: rowsCol, expr: { k: 'lit', v: 0, t: 'int', nn: true } }
                : i));
              return P.projectAs(filtered, outItems);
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

// --- 5. Relational algebra cleanup (PK distinct, stacked GROUP BY, FD join keys, dead 1-side LEFT JOIN) ---

// Extract dimension lookups available on a relation `r`:
// Map<table, Array<{ keyCol, viaLeftJoin, attrs: Map<lineage, col> }>>
function dimLookups(r, model, out = new Map()) {
  if (!r || !model) return out;
  const add = (table, entry) => {
    const list = out.get(table) ?? [];
    list.push(entry);
    out.set(table, list);
  };
  if (r.k === 'scan') {
    const pk = r.cols.find(c => c.lineage && isOneSideKey(c.lineage, model));
    if (pk) {
      const attrs = new Map();
      for (const c of r.cols) if (c.lineage && c !== pk) attrs.set(c.lineage, c);
      add(r.table, { keyCol: pk, viaLeftJoin: false, attrs });
    }
    return out;
  }
  if (r.k === 'distinct') return dimLookups(r.src, model, out);
  if (r.k === 'project') {
    const inner = dimLookups(r.src, model);
    const colMap = new Map();
    for (const it of r.items) if (it.expr.k === 'ref') colMap.set(it.expr.col, it.col);
    for (const [tb, list] of inner) {
      for (const e of list) {
        const nk = colMap.get(e.keyCol);
        if (!nk) continue;
        const attrs = new Map();
        for (const [lin, c] of e.attrs) if (colMap.has(c)) attrs.set(lin, colMap.get(c));
        if (attrs.size) add(tb, { keyCol: nk, viaLeftJoin: e.viaLeftJoin, attrs });
      }
    }
    return out;
  }
  if (r.k === 'join') {
    dimLookups(r.left, model, out);
    if (r.kind === 'left' && r.right.k === 'scan' && r.on?.k === 'pop' && r.on.op === 'eq') {
      const [a, b] = r.on.a;
      const rightSet = new Set(r.right.cols);
      if (a.k === 'ref' && b.k === 'ref') {
        const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
        const fkRef = dimRef === a ? b : a;
        if (dimRef && !rightSet.has(fkRef.col) && isOneSideKey(dimRef.col.lineage, model)) {
          const attrs = new Map();
          for (const c of r.right.cols) if (c.lineage && c !== dimRef.col) attrs.set(c.lineage, c);
          if (attrs.size) add(r.right.table, { keyCol: fkRef.col, viaLeftJoin: true, attrs });
        }
      }
    } else if (r.kind === 'inner') {
      dimLookups(r.right, model, out);
    }
  }
  return out;
}

function simplifyRelAlgebra(root, model) {
  if (!model) return root;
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

    // 5a. Drop DISTINCT directly over a table scan (or ref-only projection of a scan) containing a unique/PK col.
    if (r.k === 'distinct') {
      if (r.src.k === 'scan' && r.src.cols.some(c => c.lineage && isOneSideKey(c.lineage, model))) return r.src;
      if (r.src.k === 'project' && r.src.src.k === 'scan'
        && r.src.items.every(i => i.expr.k === 'ref')
        && r.src.items.some(i => i.expr.col.lineage && isOneSideKey(i.expr.col.lineage, model))) return r.src;
    }

    // 5b. Collapse stacked identical-key GROUP BY: γ_{K; SUM/MIN/MAX(a)}(γ_{K; a}(R)) -> π(γ_{K; a}(R)).
    if (r.k === 'aggregate' && r.keys.length && r.keys.every(k => k.expr.k === 'ref')) {
      let cur = r.src;
      const resolve = c => {
        let x = c;
        for (const m of maps) x = m.get(x) ?? x;
        return x;
      };
      const maps = [];
      while (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
        maps.push(new Map(cur.items.map(i => [i.col, i.expr.col])));
        cur = cur.src;
      }
      let innerKeySet = null, innerAggCols = null;
      if (cur.k === 'aggregate' && cur.keys.length === r.keys.length) {
        innerKeySet = new Set(cur.keys.map(k => k.col));
        innerAggCols = new Set(cur.aggs.map(a => a.col));
      } else if (cur.k === 'shared' && cur.def.rel.k === 'aggregate' && cur.def.rel.keys.length === r.keys.length) {
        const defAgg = cur.def.rel;
        const dKeys = new Set(defAgg.keys.map(k => k.col));
        const dAggs = new Set(defAgg.aggs.map(a => a.col));
        innerKeySet = new Set();
        innerAggCols = new Set();
        cur.cols.forEach((c, i) => {
          if (dKeys.has(cur.picks[i])) innerKeySet.add(c);
          if (dAggs.has(cur.picks[i])) innerAggCols.add(c);
        });
      }
      if (innerKeySet && innerKeySet.size === r.keys.length) {
        const mappedKeys = r.keys.map(k => resolve(k.expr.col));
        const sameKeys = mappedKeys.every(c => innerKeySet.has(c)) && new Set(mappedKeys).size === r.keys.length;
        const passAggs = r.aggs.every(a => (a.fn === 'sum' || a.fn === 'min' || a.fn === 'max')
          && !hasExtraExpr(a) && a.arg?.k === 'ref' && innerAggCols.has(resolve(a.arg.col)));
        if (sameKeys && passAggs) {
          const items = [
            ...r.keys.map((k, i) => ({ col: k.col, expr: P.ref(mappedKeys[i]) })),
            ...r.aggs.map(a => ({ col: a.col, expr: P.ref(resolve(a.arg.col)) })),
          ];
          return P.projectAs(cur, items);
        }
      }
    }

    // 5c. Prune functionally-dependent redundant join conjuncts (e.g. L.CustomerKey = R.CustomerKey
    // AND L.Continent ≡ R.Continent -> L.CustomerKey = R.CustomerKey).
    if (r.k === 'join' && (r.kind === 'left' || r.kind === 'inner') && r.on) {
      const cs = conjuncts(r.on);
      if (cs.length >= 2) {
        const Lset = new Set(r.left.cols), Rset = new Set(r.right.cols);
        const eqPairs = new Map(); // lCol -> Map<rCol, op>
        const addEq = (lc, rc, op) => {
          let m = eqPairs.get(lc);
          if (!m) { m = new Map(); eqPairs.set(lc, m); }
          if (op === 'eq' || !m.has(rc)) m.set(rc, op);
        };
        for (const c of cs) {
          if (c.k === 'pop' && (c.op === 'eq' || c.op === 'key') && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
            const [a, b] = c.a;
            if (Lset.has(a.col) && Rset.has(b.col)) addEq(a.col, b.col, c.op);
            else if (Rset.has(a.col) && Lset.has(b.col)) addEq(b.col, a.col, c.op);
          }
        }
        if (eqPairs.size) {
          const lLook = dimLookups(r.left, model), rLook = dimLookups(r.right, model);
          const redundant = c => {
            if (c.k !== 'pop' || c.op !== 'key' || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') return false;
            const [a, b] = c.a;
            const [lc, rc] = Lset.has(a.col) && Rset.has(b.col) ? [a.col, b.col]
              : Rset.has(a.col) && Lset.has(b.col) ? [b.col, a.col] : [null, null];
            if (!lc || !lc.lineage || lc.lineage !== rc.lineage) return false;
            const lList = lLook.get(lc.lineage.table), rList = rLook.get(lc.lineage.table);
            if (!lList || !rList) return false;
            for (const le of lList) {
              if (le.attrs.get(lc.lineage) !== lc) continue;
              const rm = eqPairs.get(le.keyCol);
              if (!rm) continue;
              for (const re of rList) {
                if (re.attrs.get(rc.lineage) !== rc) continue;
                const op = rm.get(re.keyCol);
                if (!op) continue;
                if (op === 'eq' || le.viaLeftJoin === re.viaLeftJoin) return true;
              }
            }
            return false;
          };
          const kept = cs.filter(c => !redundant(c));
          if (kept.length && kept.length < cs.length) return { ...r, on: P.and(kept) };
        }
      }
    }

    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  let out = { ...root, src: R(root.src) };

  // 5d. Drop unused row-preserving many-to-one LEFT JOINs to dimension scans (`fk = D.pk`, D unreferenced).
  const dropDead = (rel, want, defNeeds) => {
    const union = (...sets) => { const s = new Set(); for (const x of sets) for (const v of x) s.add(v); return s; };
    const needDef = (d, c) => { let s = defNeeds.get(d); if (!s) { s = new Set(); defNeeds.set(d, s); } s.add(c); };
    const S = x => {
      if (!x || typeof x !== 'object') return x;
      if (x.k === 'exists') return { ...x, rel: N(x.rel, new Set()) };
      if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [S(c), S(v)]), e: S(x.e) };
      if (Array.isArray(x.a)) return { ...x, a: x.a.map(S) };
      return x;
    };
    const N = (r, w) => {
      switch (r.k) {
        case 'select': {
          const src = N(r.src, union(w, deepRefs(r.pred)));
          return { ...r, src, pred: S(r.pred), cols: src.cols };
        }
        case 'project': {
          let items = r.items.filter(i => w.has(i.col));
          if (!items.length && r.items.length) items = [r.items[0]];
          const src = N(r.src, union(...items.map(i => deepRefs(i.expr))));
          return { ...r, src, items: items.map(i => ({ ...i, expr: S(i.expr) })), cols: items.map(i => i.col) };
        }
        case 'distinct': {
          const src = N(r.src, new Set(r.src.cols));
          return { ...r, src, cols: src.cols };
        }
        case 'aggregate': {
          const src = N(r.src, union(...r.keys.map(k => deepRefs(k.expr)), ...r.aggs.map(aggRefs)));
          return { ...r, src, keys: r.keys.map(k => ({ ...k, expr: S(k.expr) })), aggs: r.aggs.map(a => ({ ...a, arg: a.arg && S(a.arg) })) };
        }
        case 'join': {
          if (r.kind === 'left' && r.right.k === 'scan' && r.on?.k === 'pop' && r.on.op === 'eq'
            && !r.right.cols.some(c => w.has(c))) {
            const [a, b] = r.on.a;
            const rightSet = new Set(r.right.cols);
            if (a.k === 'ref' && b.k === 'ref') {
              const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
              if (dimRef && isOneSideKey(dimRef.col.lineage, model)) return N(r.left, w);
            }
          }
          const on = r.on ? deepRefs(r.on) : new Set();
          const left = N(r.left, union(w, on)), right = N(r.right, union(w, on));
          return { ...r, left, right, on: r.on && S(r.on), cols: [...left.cols, ...right.cols] };
        }
        case 'apply': {
          const left = N(r.left, union(w, free(r.right))), right = N(r.right, w);
          return { ...r, left, right, cols: [...left.cols, ...right.cols] };
        }
        case 'union': {
          const srcs = r.srcs.map((s, k) => N(s, new Set(r.picks[k])));
          return { ...r, srcs };
        }
        case 'window': {
          const src = N(r.src, union(w, ...r.part.map(p => deepRefs(p)), ...r.fns.flatMap(f => [...(f.a ?? []).map(x => deepRefs(x)), ...f.order.map(o => deepRefs(o.expr))])));
          return { ...r, src, part: r.part.map(S), fns: r.fns.map(f => ({ ...f, ...(f.a ? { a: f.a.map(S) } : {}), order: f.order.map(o => ({ ...o, expr: S(o.expr) })) })), cols: [...src.cols, ...r.fns.map(f => f.col)] };
        }
        case 'shared': {
          for (const c of r.picks) needDef(r.def, c);
          return r;
        }
        case 'series': return r.src ? { ...r, src: N(r.src, union(deepRefs(r.start), deepRefs(r.end), deepRefs(r.step))) } : r;
        case 'output': {
          const src = N(r.src, union(...r.items.map(i => deepRefs(i.expr)), ...r.order.map(o => deepRefs(o.expr))));
          return { ...r, src, items: r.items.map(i => ({ ...i, expr: S(i.expr) })), order: r.order.map(o => ({ ...o, expr: S(o.expr) })) };
        }
      }
      return r;
    };
    return N(rel, want);
  };
  const defNeeds = new Map();
  const top = dropDead(out, new Set(), defNeeds);
  const defs = out.defs ?? [];
  for (let i = defs.length - 1; i >= 0; i--) {
    const d = defs[i];
    if (defNeeds.has(d)) d.rel = dropDead(d.rel, defNeeds.get(d), defNeeds);
  }
  const cleaned = { ...top, defs };
  // Re-run collapse/prune once after dead 1-side LEFT JOIN removal exposes stacked GROUP BYs (20, 47).
  for (const d of cleaned.defs ?? []) d.rel = R(d.rel);
  return { ...cleaned, src: R(cleaned.src) };
}

// Check if relation `r` is provably unique on key columns `keyCols` (e.g. aggregate grouped by keyCols,
// distinct on keyCols, or select/ref-only project over one).
function uniqueOnCols(r, keyCols) {
  let cur = r, cols = keyCols;
  for (;;) {
    if (cur.k === 'select') { cur = cur.src; continue; }
    if (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
      const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
      if (!cols.every(c => m.has(c))) return false;
      cols = cols.map(c => m.get(c));
      cur = cur.src;
      continue;
    }
    if (cur.k === 'shared') {
      const m = new Map(cur.cols.map((c, i) => [c, cur.picks[i]]));
      if (!cols.every(c => m.has(c))) return false;
      cols = cols.map(c => m.get(c));
      cur = cur.def.rel;
      continue;
    }
    if (cur.k === 'aggregate') {
      const kSet = new Set(cols);
      return cur.keys.length > 0 && cur.keys.every(k => kSet.has(k.col));
    }
    if (cur.k === 'distinct') {
      const kSet = new Set(cols);
      return cur.cols.every(c => kSet.has(c));
    }
    return false;
  }
}

// --- 5e. Collapse self-window join/apply: `L ⟕_{K} γ_{K; MAX(w)}(window(L'))` or `L ×ᴬ γ MAX(w)(σ_{K} window(L'))` -> `window(L)` (37, 38) ---
function collapseSelfWindow(root) {
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  // Unwrap `γ_{K; MAX(w)}(π?(window(src)))` (unnested) or `γ_{MAX(w)}(σ_{K≡outer}(π?(window(src))))` (correlated).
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

    // Correlated form (DuckDB): `L ×ᴬ γ_{MAX(w) → out} (σ_{winKeys ≡ lKeys} (π?(window(L'))))`
    // (Also handles after liftEqui: `L ×ᴬ γ_{MAX(ic) → out} (σ_{gKeys ≡ lKeys} (γ_{gKeys; MAX(w) → ic} (window(L'))))`)
    if (r.k === 'apply' && r.right.k === 'aggregate' && !r.right.keys.length && r.right.aggs.length === 1
      && r.right.aggs[0].fn === 'max' && r.right.aggs[0].arg?.k === 'ref' && r.right.src.k === 'select') {
      const outCol = r.right.aggs[0].col;
      const sel = r.right.src;
      let winNode = sel.src, wRef = r.right.aggs[0].arg.col, eqKeyMap = null;
      if (winNode.k === 'aggregate' && winNode.aggs.length === 1 && winNode.aggs[0].fn === 'max'
        && winNode.aggs[0].col === wRef && winNode.aggs[0].arg?.k === 'ref'
        && winNode.keys.every(k => k.expr.k === 'ref')) {
        eqKeyMap = new Map(winNode.keys.map(k => [k.col, k.expr.col]));
        wRef = winNode.aggs[0].arg.col;
        winNode = winNode.src;
      }
      const uw = unwrapWindow(winNode);
      if (uw) {
        const wCol = uw.colMap.get(wRef);
        const wFn = uw.win.fns.find(f => f.col === wCol);
        if (wFn) {
          const lSet = new Set(r.left.cols), cs = conjuncts(sel.pred);
          const lKeys = [], wKeys = [];
          let ok = cs.length > 0;
          for (const c of cs) {
            if (c.k !== 'pop' || c.op !== 'key' || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') { ok = false; break; }
            const [a, b] = c.a;
            const [lc, wc] = lSet.has(a.col) ? [a.col, b.col] : lSet.has(b.col) ? [b.col, a.col] : [null, null];
            if (!lc) { ok = false; break; }
            const rawWc = eqKeyMap ? eqKeyMap.get(wc) : wc;
            const mappedWc = uw.colMap.get(rawWc);
            if (!mappedWc || !uw.win.src.cols.includes(mappedWc)) { ok = false; break; }
            lKeys.push(lc);
            wKeys.push(mappedWc);
          }
          if (ok) {
            const fused = inlineWindow(r.left, uw.win, wFn, lKeys, wKeys, outCol);
            if (fused) return fused;
          }
        }
      }
    }

    // Unnested form (T-SQL, Polars, DataFusion): `L ⟕_{lKeys ≡ aggKeys} γ_{aggKeys; MAX(w) → out} (π?(window(L')))`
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

// --- 5f. Collapse ROLLUP UNION ALL over a shared base aggregate into GROUPING SETS (16, etc.) ---
// When every branch of a UNION ALL reads the same shared aggregate B (either B directly or an
// additive SUM/MIN/MAX rollup of B on a subset of B's stored grouping keys), rewrite the entire
// UNION ALL into a single standard Substrait AggregateRel with multiple `groupings` (`sets`) and
// its 0-based `setCol` index. Eliminates 4x-14x CTE fan-out on non-materializing engines
// (DataFusion, T-SQL) and scans the fact table once on every engine.
function collapseRollupUnion(root) {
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

export function rollup(root, options = {}) {
  const model = options?.model ?? null;
  let r = simplifyNullGuards(root);
  r = liftEqui(r);
  r = deferFdJoins(r, model);
  r = dedupUnderInequalityDcount(r);
  r = stripIdentityDimJoin(r, model);
  r = mergeDistinctAndMinMax(r, model);
  r = coalesceFilteredDistincts(r, model);
  r = rollupFromFiner(r, model);
  r = pushDistinctFkBelowJoin(r, model);
  r = splitInequalityDcount(r);
  // Prune dead project items first (without dropping FD join keys yet), then simplify range joins,
  // then run full relational cleanup (FD join-key pruning + dead 1-side LEFT JOIN removal).
  r = simplifyFunctionalRangeJoin(r, model);
  r = simplifyRelAlgebra(r, model);
  r = simplifyFunctionalRangeJoin(r, model);
  r = simplifyRelAlgebra(r, model);
  r = collapseSelfWindow(r);
  r = collapseRollupUnion(r);
  return r;
}

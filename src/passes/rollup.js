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
          const keyMap = new Map(); // src col -> key spec
          const innerKeys = [];
          const innerPreds = [...closed];
          for (const e of eqs) {
            if (e.op === 'eq') innerPreds.push(P.notNull(P.ref(e.col)));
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

// Extract a closed `δ Distinct(π items (src))` provider's column mapping.
function distinctProvider(r) {
  if (r.k !== 'distinct' || r.src.k !== 'project' || free(r).size || !hasWork(r.src.src)) return null;
  const items = r.src.items;
  if (!items.length || !items.every(i => i.expr.k === 'ref')) return null;
  const src = r.src.src;
  const csrc = canon(src, true);
  const idxs = items.map(i => csrc.cols.indexOf(i.expr.col));
  if (idxs.some(i => i < 0)) return null;
  return { node: r, src, csrc, idxs, cols: items.map(i => i.col) };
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
    const sp = starSumProvider(r, model);
    if (sp) starProviders.push(sp);
    scalarsOf(r).forEach(scanExpr);
    kids(r).forEach(collect);
  };
  for (const d of root.defs ?? []) collect(d.rel);
  collect(root.src);

  if (!distProviders.length && !fkProviders.length && !starProviders.length) return root;

  // Index distinct providers by base canonical key.
  const distByBase = new Map();
  for (const dp of distProviders) {
    const list = distByBase.get(dp.csrc.key) ?? [];
    list.push(dp);
    distByBase.set(dp.csrc.key, list);
  }

  // Track which exact provider nodes must not rewrite themselves.
  const providerNodes = new Set([...distProviders.map(p => p.node), ...fkProviders.map(p => p.node), ...starProviders.map(p => p.node)]);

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
    if (!fkProviders.length || r.k !== 'aggregate' || !r.keys.length || providerNodes.has(r)) return null;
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

    for (const fp of fkProviders) {
      if (fp.table !== factScan.table || fp.fkLin !== fkRef.col.lineage) continue;
      // Verify every aggregate in r can be rewritten over (fp ⟕ dimScan):
      //   - count_distinct(fkRef) -> count_values(newFk)
      //   - max(isNull(fkRef))    -> max(isNull(newFk))
      //   - sum(expr) matching fp.argKey -> sum(newSum)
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
    return null;
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, rewriteScalar);

    // 3a: Roll up `γ by G; COUNT(DISTINCT c), [MAX(isNull(c))] (src)` from a closed `δ Distinct(G ∪ {c}) (src)`.
    if (r.k === 'aggregate' && r.keys.length && r.aggs.length && !providerNodes.has(r) && distByBase.size) {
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
              if (dp.idxs.length !== wantSet.size || !dp.idxs.every(i => wantSet.has(i))) continue;
              const copy = clone(dp.node).rel;
              const byIdx = new Map(dp.idxs.map((idx, pos) => [idx, copy.cols[pos]]));
              const newC = byIdx.get(cIdx);
              const newKeys = r.keys.map((k, i) => ({ ...k, expr: P.ref(byIdx.get(gIdxs[i])) }));
              const newAggs = r.aggs.map(a => {
                if (a.fn === 'count_distinct') return { ...a, fn: 'count_values', arg: P.ref(newC) };
                return { ...a, arg: subst(a.arg, new Map([[cd.arg.col, newC]])) };
              });
              return { ...r, src: copy, keys: newKeys, aggs: newAggs };
            }
          }
        }
      }
    }

    // 3b: Reuse a pre-aggregated FK SUM `γ by fk; SUM(expr) (Sales)` for `Sales ⟕ Dim` groupings (50).
    const fkRewritten = tryFkReuse(r);
    if (fkRewritten) return fkRewritten;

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
  let r = liftEqui(root);
  r = coalesceFilteredDistincts(r, model);
  r = rollupFromFiner(r, model);
  r = dedupUnderInequalityDcount(r);
  return r;
}

import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, free, subst } from '../decorrelate.js';
import { canon } from '../fuse.js';
import { clone } from '../clone.js';
import { hasWork, hasExtraExpr, deepRefs, isOneSideKey, starShape, isNullFlagExpr, DUP_INSENSITIVE } from './helpers.js';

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

// --- 0. Non-null predicate simplification (strip redundant COALESCE / IS NULL guards) -------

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

// A star SUM whose fact is grouped by its foreign keys below the joins, whatever their number:
//   γ by G; SUM(inner_sum) ((γ by fk1, fk2, ..; SUM(expr) (scan(fact))) ⟕ dim1 ⟕ dim2 ..)
// or the fact's rows themselves joined (a host's row counts can say that grouping saves nothing).
// -> { table, argKey, joins: [{ right, dimCol, fkLin, sig }] }, each join by one of the fact's keys.
function matchPreaggregatedStar(r, model) {
  if (r.k !== 'aggregate' || r.sets || !r.keys.length || r.aggs.length !== 1 || r.aggs[0].fn !== 'sum' || !r.aggs[0].arg || hasExtraExpr(r.aggs[0])) return null;
  const direct = starShape(r.src, model);
  if (direct) {
    const own = new Set(direct.base.cols), argKey = lineageExprKey(r.aggs[0].arg);
    if (!argKey || !direct.joins.length || direct.joins.some(j => !own.has(j.leftCol) || !joinEdgeSig(j.leftCol, j.dimCol))) return null;
    return { table: direct.base.table, argKey, fkOf: new Map(),
      joins: direct.joins.map(j => ({ right: j.right, dimCol: j.dimCol, fkLin: j.leftCol.lineage, sig: joinEdgeSig(j.leftCol, j.dimCol) })) };
  }
  if (r.aggs[0].arg.k !== 'ref') return null;
  const joins = [];
  let cur = r.src;
  while (cur.k === 'join' && cur.kind === 'left' && cur.right.k === 'scan' && cur.on?.k === 'pop' && cur.on.op === 'eq') {
    const [a, b] = cur.on.a;
    if (a.k !== 'ref' || b.k !== 'ref') return null;
    const right = new Set(cur.right.cols);
    const [dim, fk] = right.has(a.col) ? [a.col, b.col] : [b.col, a.col];
    if (!right.has(dim) || right.has(fk) || !isOneSideKey(dim.lineage, model)) return null;
    joins.push({ right: cur.right, dimCol: dim, fk });
    cur = cur.left;
  }
  const inner = cur;
  if (!joins.length || inner.k !== 'aggregate' || inner.sets || inner.src.k !== 'scan' || inner.aggs.length !== 1 || inner.aggs[0].fn !== 'sum'
    || !inner.aggs[0].arg || hasExtraExpr(inner.aggs[0]) || inner.aggs[0].col !== r.aggs[0].arg.col) return null;
  const fkOf = new Map(inner.keys.filter(k => k.expr.k === 'ref' && k.expr.col.lineage).map(k => [k.col, k.expr.col]));
  const argKey = lineageExprKey(inner.aggs[0].arg);
  if (!argKey || joins.some(j => !fkOf.has(j.fk))) return null;
  return { table: inner.src.table, argKey, fkOf,
    joins: joins.reverse().map(j => ({ right: j.right, dimCol: j.dimCol, fkLin: fkOf.get(j.fk).lineage, sig: joinEdgeSig(fkOf.get(j.fk), j.dimCol) })) };
}

function containsNode(r, target, seen = new Set()) {
  if (!r || typeof r !== 'object') return false;
  if (r === target) return true;
  if (r.k === 'shared' && r.def?.rel && !seen.has(r.def)) {
    seen.add(r.def);
    if (containsNode(r.def.rel, target, seen)) return true;
  }
  return kids(r).some(k => containsNode(k, target, seen));
}

export function rollupFromFiner(root, model) {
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

    // 3c2: The same from a finer SUM that lacks some of its dimensions but keeps their foreign keys
    // (sales by category and year from sales by category and date): those joined to it, no fact read.
    // (A provider itself may be read off one of fewer joins: a chain of those ends.)
    if (starProviders.length) {
      const star = matchPreaggregatedStar(r, model);
      for (const sp of star ? starProviders : []) {
        if (sp.table !== star.table || sp.argKey !== star.argKey || !sp.joinSigs.size || containsNode(r, sp.node)) continue;
        const have = star.joins.filter(j => sp.joinSigs.has(j.sig)), extra = star.joins.filter(j => !sp.joinSigs.has(j.sig));
        if (have.length !== sp.joinSigs.size || !extra.length) continue;
        const at = sig => sp.keySigs.indexOf(sig);
        const nameOf = lin => `${lin.table.name}.${lin.name}`;
        if (extra.some(j => at(nameOf(j.fkLin)) < 0)) continue;
        // Each key read off a joined dimension, or one of the finer SUM's own.
        const own = new Set(extra.flatMap(j => j.right.cols));
        const colAt = c => at(nameOf((star.fkOf.get(c) ?? c).lineage ?? { table: {} }));
        if (r.keys.some(k => k.expr.k !== 'ref' || (!own.has(k.expr.col) && colAt(k.expr.col) < 0))) continue;
        const copy = clone(sp.node), out = i => P.ref(copy.map.get(sp.keyCols[i]));
        const src = extra.reduce((l, j) => P.join('left', l, j.right, P.eq(P.ref(j.dimCol), out(at(nameOf(j.fkLin))))), copy.rel);
        return { ...r, src, keys: r.keys.map(k => (own.has(k.expr.col) ? k : { ...k, expr: out(colAt(k.expr.col)) })),
          aggs: [{ ...r.aggs[0], arg: P.ref(copy.map.get(sp.sumCol)) }] };
      }
    }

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

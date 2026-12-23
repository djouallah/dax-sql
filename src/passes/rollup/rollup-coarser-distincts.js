import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, free, existsOf } from '../decorrelate.js';
import { canon } from '../fuse.js';
import { clone } from '../clone.js';
import { hasWork, isOneSideKey, starShape } from './helpers.js';

// --- 3b. Roll up coarser DISTINCT(G) from closed finer DISTINCT(G ∪ X) / GROUP BY(G ∪ X) ---
// Eliminates redundant full fact scans when a query computes overlapping DISTINCT projections over
// the same unfiltered fact star (e.g. TPC-DS blind-0040, fuzz3-0112, adv-rp-customer-new-vs-returning:
// DISTINCT(brand, state) rolls up from DISTINCT(item_sk, brand, state); DISTINCT(cust_sk) rolls up
// from DISTINCT(cust_sk, year, qoy)).
export function rollupCoarserDistincts(root, model) {
  if (!model) return root;
  const canonMemo = new WeakMap();
  const getCanon = b => { let c = canonMemo.get(b); if (!c) { c = canon(b, true); canonMemo.set(b, c); } return c; };
  const unwrap = r => {
    let cur = r;
    const seen = new Set();
    while (cur?.k === 'shared' && cur.def?.rel && !seen.has(cur.def)) {
      seen.add(cur.def);
      cur = cur.def.rel;
    }
    return cur;
  };
  const infoOf = r => {
    if (r.k === 'distinct') {
      if (r.src.k === 'project' && r.src.items.length && r.src.items.length <= 8 && r.src.items.every(i => i.expr.k === 'ref')) {
        const base = r.src.src;
        const real = unwrap(base);
        if (real.k !== 'scan' && !hasWork(real)) return null;
        if (real.k === 'scan' && r.src.items.some(i => isOneSideKey(i.expr.col.lineage, model))) return null;
        if (free(r).size) return null;
        const star = real.k === 'scan' ? { base: real, joins: [] } : starShape(real, model);
        const csrc = getCanon(base);
        const idxs = r.src.items.map(i => csrc.cols.indexOf(i.expr.col));
        if (idxs.some(i => i < 0)) return null;
        const lins = r.src.items.map(i => i.expr.col.lineage);
        return { node: r, isDistinct: true, base, star, csrc, idxs, cols: r.src.items.map(i => i.col), lins };
      }
      if (r.src.k === 'scan' && r.cols.length && r.cols.length <= 8 && r.cols.every(c => c.lineage)) {
        if (r.cols.some(c => isOneSideKey(c.lineage, model))) return null;
        const base = r.src;
        const csrc = getCanon(base);
        const idxs = r.cols.map(c => csrc.cols.indexOf(c));
        return { node: r, isDistinct: true, base, star: { base, joins: [] }, csrc, idxs, cols: r.cols, lins: r.cols.map(c => c.lineage) };
      }
    }
    if (r.k === 'aggregate' && !r.sets && r.keys.length && r.keys.length <= 8 && r.keys.every(k => k.expr.k === 'ref')) {
      const base = r.src;
      const real = unwrap(base);
      if (real.k !== 'scan' && !hasWork(real)) return null;
      if (free(r).size) return null;
      const star = real.k === 'scan' ? { base: real, joins: [] } : starShape(real, model);
      const csrc = getCanon(base);
      const idxs = r.keys.map(k => csrc.cols.indexOf(k.expr.col));
      if (idxs.some(i => i < 0)) return null;
      const lins = r.keys.map(k => k.expr.col.lineage);
      return { node: r, isDistinct: r.aggs.length === 0, base, star, csrc, idxs, cols: r.keys.map(k => k.col), lins };
    }
    return null;
  };

  const defOrder = new Map((root.defs ?? []).map((d, i) => [d, i]));
  const defMaxMemo = new Map();
  const maxDefRef = (node, memo = new WeakMap()) => {
    if (!node || typeof node !== 'object') return -1;
    if (memo.has(node)) return memo.get(node);
    let mx = -1;
    if (node.k === 'shared' && node.def) {
      const idx = defOrder.get(node.def);
      if (idx != null && idx > mx) mx = idx;
      if (!defMaxMemo.has(node.def)) {
        defMaxMemo.set(node.def, mx);
        defMaxMemo.set(node.def, Math.max(mx, maxDefRef(node.def.rel, memo)));
      }
      mx = Math.max(mx, defMaxMemo.get(node.def));
      memo.set(node, mx);
      return mx;
    }
    for (const s of scalarsOf(node)) {
      for (const ex of existsOf(s)) {
        const sub = maxDefRef(ex, memo);
        if (sub > mx) mx = sub;
      }
    }
    for (const k of kids(node)) {
      const sub = maxDefRef(k, memo);
      if (sub > mx) mx = sub;
    }
    memo.set(node, mx);
    return mx;
  };
  const maxMemo = new WeakMap();
  // Precompute maxDefRef bottom-up across defs in O(|defs|).
  for (const d of root.defs ?? []) defMaxMemo.set(d, Math.max(defOrder.get(d), maxDefRef(d.rel, maxMemo)));

  const all = [];
  const scanExpr = (x, defIdx) => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { collect(x.rel, defIdx); return; }
    if (x.k === 'case') { x.w.forEach(([c, v]) => { scanExpr(c, defIdx); scanExpr(v, defIdx); }); scanExpr(x.e, defIdx); return; }
    if (Array.isArray(x.a)) x.a.forEach(y => scanExpr(y, defIdx));
  };
  const collect = (r, defIdx) => {
    if (!r || typeof r !== 'object') return;
    const info = infoOf(r);
    if (info) { info.defIdx = defIdx; info.maxDef = maxDefRef(r, maxMemo); all.push(info); }
    scalarsOf(r).forEach(s => scanExpr(s, defIdx));
    kids(r).forEach(k => collect(k, defIdx));
  };
  (root.defs ?? []).forEach((d, i) => collect(d.rel, i));
  collect(root.src, Infinity);

  if (all.length < 2) return root;

  // Direct tree containment only (no `shared` traversal: `p.maxDef < c.defIdx` already prevents
  // any def-level cycle or forward reference, and within the same def/root direct containment suffices).
  const directContains = (r, target) => {
    if (!r || typeof r !== 'object') return false;
    if (r === target) return true;
    return kids(r).some(k => directContains(k, target));
  };

  const canCover = (p, c) => {
    if (p.node === c.node || !c.isDistinct) return null;
    if (p.maxDef >= c.defIdx) return null;
    // Case A: Exact same canonical base.
    if (p.csrc.key === c.csrc.key) {
      const pIdxPos = new Map(p.idxs.map((idx, pos) => [idx, pos]));
      if (!c.idxs.every(idx => pIdxPos.has(idx))) return null;
      const pUniq = new Set(p.idxs).size, cUniq = new Set(c.idxs).size;
      if (pUniq > cUniq || (pUniq === cUniq && (!p.isDistinct || p.cols.length < c.cols.length))) {
        if (p.defIdx === c.defIdx && (directContains(c.node, p.node) || directContains(p.node, c.node))) return null;
        return { map: c.idxs.map(idx => pIdxPos.get(idx)), exactKeys: pUniq === cUniq };
      }
      return null;
    }
    // Case B: Unfiltered row-preserving many-to-one LEFT JOIN star on the same base table.
    // Cap extra joins to 1 so engines without CTE materialization (DataFusion/T-SQL) never inline a
    // wide 5-join aggregate into a narrow 1-2 join DISTINCT.
    if (p.star && c.star && p.star.base.table === c.star.base.table
      && p.star.joins.length >= c.star.joins.length
      && p.star.joins.length <= c.star.joins.length + 1
      && c.lins.every(Boolean) && p.lins.every(Boolean)) {
      const used = new Set();
      for (const cj of c.star.joins) {
        const idx = p.star.joins.findIndex((pj, pi) => !used.has(pi)
          && pj.right.table === cj.right.table
          && pj.leftCol.lineage === cj.leftCol.lineage
          && pj.dimCol.lineage === cj.dimCol.lineage);
        if (idx < 0) return null;
        used.add(idx);
      }
      const pLinPos = new Map(p.lins.map((l, pos) => [l, pos]));
      if (!c.lins.every(l => pLinPos.has(l))) return null;
      const pUniq = pLinPos.size, cUniq = new Set(c.lins).size;
      if (pUniq > cUniq || (pUniq === cUniq && (!p.isDistinct || p.cols.length < c.cols.length))) {
        if (p.defIdx === c.defIdx && (directContains(c.node, p.node) || directContains(p.node, c.node))) return null;
        return { map: c.lins.map(l => pLinPos.get(l)), exactKeys: pUniq === cUniq };
      }
    }
    return null;
  };

  // Index candidates by base key and star table so matching is O(bucket^2) instead of O(|all|^2).
  const byCsrc = new Map(), byTable = new Map();
  const pushBucket = (m, k, v) => { let a = m.get(k); if (!a) { a = []; m.set(k, a); } a.push(v); };
  for (const x of all) {
    pushBucket(byCsrc, x.csrc.key, x);
    if (x.star) pushBucket(byTable, x.star.base.table, x);
  }
  const candidatesFor = c => {
    const out = new Set();
    for (const p of byCsrc.get(c.csrc.key) ?? []) out.add(p);
    if (c.star) for (const p of byTable.get(c.star.base.table) ?? []) out.add(p);
    return [...out];
  };

  const hasFiner = new Set();
  for (const c of all) {
    if (!c.isDistinct) continue;
    if (candidatesFor(c).some(p => canCover(p, c) !== null)) hasFiner.add(c.node);
  }
  const replacements = new Map();
  for (const c of all) {
    if (!hasFiner.has(c.node)) continue;
    let bestP = null, bestRes = null, bestScore = Infinity;
    for (const p of candidatesFor(c)) {
      if (hasFiner.has(p.node)) continue;
      const res = canCover(p, c);
      if (!res) continue;
      const score = (p.star ? p.star.joins.length : 0) * 100 + p.cols.length;
      if (score < bestScore) { bestP = p; bestRes = res; bestScore = score; }
    }
    if (!bestP) continue;
    const copy = clone(bestP.node);
    const items = c.cols.map((col, i) => ({ col, expr: P.ref(copy.map.get(bestP.cols[bestRes.map[i]])) }));
    const proj = P.projectAs(copy.rel, items);
    replacements.set(c.node, bestRes.exactKeys ? proj : P.distinct(proj));
  }
  if (!replacements.size) return root;

  const swapScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: swap(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [swapScalar(c), swapScalar(v)]), e: swapScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(swapScalar) };
    return x;
  };
  const swap = r => {
    if (replacements.has(r)) return replacements.get(r);
    return mapScalars(mapKids(r, swap), swapScalar);
  };
  for (const d of root.defs ?? []) d.rel = swap(d.rel);
  return { ...root, src: swap(root.src) };
}

// --- 4. Pre-deduplicate narrow fact scans under COUNT(DISTINCT) + inequality filter (06) ---

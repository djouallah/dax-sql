import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, conjuncts, existsOf } from '../decorrelate.js';
import { canon } from '../fuse.js';
import { clone } from '../clone.js';

export const hasWorkMemo = new WeakMap();

export const hasWork = r => {
  if (!r || typeof r !== 'object') return false;
  if (hasWorkMemo.has(r)) return hasWorkMemo.get(r);
  const v = r.k === 'join' || r.k === 'aggregate' || r.k === 'distinct' || r.k === 'window' || r.k === 'union' || kids(r).some(hasWork);
  hasWorkMemo.set(r, v);
  return v;
};

// A scalar with the relation of each EXISTS in it rewritten by `R`.
export function mapExists(x, R) {
  if (!x || typeof x !== 'object') return x;
  if (x.k === 'exists') return { ...x, rel: R(x.rel) };
  if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [mapExists(c, R), mapExists(v, R)]), e: mapExists(x.e, R) };
  if (Array.isArray(x.a)) return { ...x, a: x.a.map(y => mapExists(y, R)) };
  return x;
}

export const hasExists = x => existsOf(x).length > 0;

export const hasExtraExpr = a => Boolean(a.extra?.order?.length || a.extra?.delim || a.extra?.k);

export const INEQ = new Set(['lt', 'le', 'gt', 'ge']);

export function deepRefs(x, out = new Set()) {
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

export function hasInequality(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'pop' && INEQ.has(x.op)) return true;
  if (x.k === 'case') return x.w.some(([c, v]) => hasInequality(c) || hasInequality(v)) || hasInequality(x.e);
  return Array.isArray(x.a) && x.a.some(hasInequality);
}

export function isOneSideKey(col, model) {
  if (!col) return false;
  if (col.unique || col.table?.key === col) return true;
  return Boolean(model?.relationships.some(r => r.to === col && r.toCard === 'one'));
}

// Extract a scan + chain of many-to-one row-preserving LEFT JOINs on dimension keys.
// Returns { base: scanNode, joins: [{ right: scanNode, on: eqNode, fkCol, dimKeyCol }], cols: Map<col, lineage> }
// or null if not of that shape.
export function starShape(r, model) {
  const joins = [];
  let cur = r;
  const seen = new Set();
  while (cur) {
    if (cur.k === 'shared' && cur.def?.rel && !seen.has(cur.def)) {
      seen.add(cur.def);
      cur = cur.def.rel;
      continue;
    }
    if (!(cur.k === 'join' && cur.kind === 'left' && cur.right.k === 'scan' && cur.on?.k === 'pop' && cur.on.op === 'eq')) break;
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
  if (!cur || cur.k !== 'scan') return null;
  joins.reverse();
  return { base: cur, joins };
}

export function extractJoinChain(r) {
  const steps = [];
  let cur = r;
  while (cur.k === 'join' && (cur.kind === 'left' || cur.kind === 'inner')) {
    steps.push({ kind: cur.kind, right: cur.right, on: cur.on });
    cur = cur.left;
  }
  steps.reverse();
  return { base: cur, steps };
}

export function buildJoinChain(base, steps, skipIdx) {
  let cur = base;
  for (let i = 0; i < steps.length; i++) {
    if (i === skipIdx) continue;
    cur = P.join(steps[i].kind, cur, steps[i].right, steps[i].on);
  }
  return cur;
}

export function matchFdStep(step, leftCols, model) {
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

export function aggRefs(a) {
  const out = new Set();
  if (a.arg) deepRefs(a.arg, out);
  if (a.extra?.delim) deepRefs(a.extra.delim, out);
  if (a.extra?.k) deepRefs(a.extra.k, out);
  if (a.extra?.order) for (const o of a.extra.order) deepRefs(o.expr, out);
  return out;
}

// Columns referenced in any INNER JOIN ON condition (propagated backward through pass-through
// projections and shared definitions). Deferring a LEFT JOIN above GROUP BY/DISTINCT when the
// deferred columns are joined on by an enclosing INNER JOIN destroys the aggregation barrier and
// lets optimizers commute the INNER JOIN below the deferred LEFT JOINs into a Cartesian blowup.
export function innerJoinKeyCols(root) {
  const cols = new Set();
  const projs = [], shareds = [];
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { walk(x.rel); return; }
    if (x.k === 'case') { x.w.forEach(([c, v]) => { walkScalar(c); walkScalar(v); }); walkScalar(x.e); return; }
    if (Array.isArray(x.a)) x.a.forEach(walkScalar);
  };
  const walk = r => {
    if (!r || typeof r !== 'object') return;
    if (r.k === 'join') {
      if (r.kind === 'inner' && r.on) for (const c of deepRefs(r.on)) cols.add(c);
      if (r.on) walkScalar(r.on);
      walk(r.left); walk(r.right);
      return;
    }
    if (r.k === 'project') projs.push(r);
    else if (r.k === 'shared') shareds.push(r);
    if (r.pred) walkScalar(r.pred);
    if (r.items) r.items.forEach(i => walkScalar(i.expr));
    if (r.keys) r.keys.forEach(k => walkScalar(k.expr));
    if (r.aggs) r.aggs.forEach(a => walkScalar(a.arg));
    for (const k of [r.src, r.left, r.right, ...(r.srcs ?? [])]) walk(k);
  };
  for (const d of root.defs ?? []) walk(d.rel);
  walk(root.src);
  for (let changed = true; changed;) {
    changed = false;
    for (const p of projs) {
      for (const it of p.items) {
        if (cols.has(it.col) && it.expr.k === 'ref' && !cols.has(it.expr.col)) { cols.add(it.expr.col); changed = true; }
      }
    }
    for (const s of shareds) {
      for (let i = 0; i < s.cols.length; i++) {
        if (cols.has(s.cols[i]) && !cols.has(s.picks[i])) { cols.add(s.picks[i]); changed = true; }
      }
    }
  }
  return cols;
}

// Check if an expression is `CASE WHEN col IS NULL THEN 1 ELSE 0 END` for column `target`.
export function isNullFlagExpr(x, target) {
  if (!x || x.k !== 'case' || x.w.length !== 1) return false;
  const [[cond, thenV]] = x.w;
  return cond.k === 'pop' && cond.op === 'isnull' && cond.a[0].k === 'ref' && cond.a[0].col === target
    && thenV.k === 'lit' && thenV.v === 1 && x.e?.k === 'lit' && x.e.v === 0;
}

export const DUP_INSENSITIVE = new Set(['count_distinct', 'min', 'max']);

// Check if relation `r` is provably unique on key columns `keyCols` (e.g. aggregate grouped by keyCols,
// distinct on keyCols, window/select/project over one, or left/inner join with unique-on-key right).
export function uniqueOnCols(r, keyCols) {
  let cur = r, cols = keyCols;
  for (;;) {
    if (cur.k === 'select') { cur = cur.src; continue; }
    if (cur.k === 'window') {
      const sSet = new Set(cur.src.cols);
      if (!cols.every(c => sSet.has(c))) return false;
      cur = cur.src;
      continue;
    }
    if (cur.k === 'project') {
      const m = new Map();
      for (const i of cur.items) if (i.expr.k === 'ref') m.set(i.col, i.expr.col);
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
    if (cur.k === 'join' && (cur.kind === 'left' || cur.kind === 'inner') && cur.on) {
      const lSet = new Set(cur.left.cols), rSet = new Set(cur.right.cols);
      const rKeyCols = [];
      for (const c of conjuncts(cur.on)) {
        if (c.k === 'pop' && (c.op === 'eq' || c.op === 'key') && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
          const [a, b] = c.a;
          if (lSet.has(a.col) && rSet.has(b.col)) rKeyCols.push(b.col);
          else if (rSet.has(a.col) && lSet.has(b.col)) rKeyCols.push(a.col);
        }
      }
      if (cols.every(c => lSet.has(c)) && rKeyCols.length && uniqueOnCols(cur.right, rKeyCols)) {
        cur = cur.left;
        continue;
      }
      return false;
    }
    if (cur.k === 'aggregate') {
      const kSet = new Set(cols);
      return cur.keys.length > 0 && cur.keys.every(k => kSet.has(k.col));
    }
    if (cur.k === 'distinct') {
      const kSet = new Set(cols);
      if (cur.cols.every(c => kSet.has(c))) return true;
      if (cur.src.k === 'project') {
        const nonLit = cur.src.items.filter(i => i.expr.k !== 'lit').map(i => i.col);
        if (nonLit.length && nonLit.every(c => kSet.has(c))) return true;
      }
      return false;
    }
    return false;
  }
}

export const isOneRow = r => {
  let cur = r;
  for (;;) {
    if (cur.k === 'aggregate' && !cur.keys.length && !cur.sets) return true;
    if (cur.k === 'project') { cur = cur.src; continue; }
    if (cur.k === 'shared') { cur = cur.def.rel; continue; }
    return false;
  }
};

// Expand `shared` references (bounded to small DAGs to avoid exponential blowup on deeply layered
// CTEs) and strip ref-only `project` wrappers so `canon` matches inline subtrees against shared CTEs.
export function canonExpanded(r, memo) {
  if (memo?.has(r)) return memo.get(r);
  const colMap = new Map();
  const resolve = c => {
    let x = c;
    const seen = new Set();
    while (colMap.has(x) && !seen.has(x)) { seen.add(x); x = colMap.get(x); }
    return x;
  };
  const substExpr = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'ref') { const m = resolve(x.col); return m === x.col ? x : P.ref(m); }
    if (x.k === 'exists') return { ...x, rel: strip(x.rel, new Set()) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [substExpr(c), substExpr(v)]), e: substExpr(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(substExpr) };
    return x;
  };
  let budget = 80;
  const strip = (node, seenDefs) => {
    if (!node || typeof node !== 'object') return node;
    if (budget <= 0) return node;
    budget--;
    if (node.k === 'shared' && node.def?.rel && !seenDefs.has(node.def) && budget > 10) {
      const nextSeen = new Set(seenDefs);
      nextSeen.add(node.def);
      const copy = clone(node.def.rel);
      const inner = strip(copy.rel, nextSeen);
      node.cols.forEach((c, i) => colMap.set(c, resolve(copy.map.get(node.picks[i]))));
      return inner;
    }
    if (node.k === 'project' && node.items.every(i => i.expr.k === 'ref')) {
      const inner = strip(node.src, seenDefs);
      for (const it of node.items) colMap.set(it.col, resolve(it.expr.col));
      return inner;
    }
    let cur = mapKids(node, k => strip(k, seenDefs));
    cur = mapScalars(cur, substExpr);
    // Normalize operand order of commutative `eq`/`key` in join ON (`L_col op R_col`) so canon
    // matches `L ⟕_{R.k ≡ L.k} R` against `L ⟕_{L.k ≡ R.k} R` identically.
    if (cur.k === 'join' && cur.on) {
      const lSet = new Set(cur.left.cols), rSet = new Set(cur.right.cols);
      const normOn = x => {
        if (!x || typeof x !== 'object') return x;
        if (x.k === 'pop' && (x.op === 'eq' || x.op === 'key') && x.a.length === 2
          && x.a[0]?.k === 'ref' && x.a[1]?.k === 'ref'
          && rSet.has(x.a[0].col) && lSet.has(x.a[1].col)) {
          return { ...x, a: [x.a[1], x.a[0]] };
        }
        if (x.k === 'pop' && x.op === 'and') return { ...x, a: x.a.map(normOn) };
        return x;
      };
      cur = { ...cur, on: normOn(cur.on) };
    }
    if (cur.k === 'union') cur = { ...cur, picks: cur.picks.map(ps => ps.map(resolve)) };
    return cur;
  };
  const stripped = strip(r, new Set());
  const c = canon(stripped, true);
  const idxOf = new Map();
  for (const rc of r.cols) {
    const idx = c.cols.indexOf(resolve(rc));
    if (idx >= 0) idxOf.set(rc, idx);
  }
  const res = { key: c.key, cols: c.cols, idxOf };
  memo?.set(r, res);
  return res;
}

export function unwrapRefProject(r) {
  let cur = r;
  const colMap = new Map(r.cols.map(c => [c, c]));
  while (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
    const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
    for (const [k, v] of colMap) if (m.has(v)) colMap.set(k, m.get(v));
    cur = cur.src;
  }
  return { rel: cur, colMap };
}

// Exact sums: a sum of floating-point values depends on the order it adds them in, which an
// engine that adds in parallel does not keep. Two sums of the same values compared (a customer's
// sales against each customer's, to count those selling as much or more) may then differ in their
// last digit, and a value fail to equal itself. A comparison whose two sides both read such sums
// has them added exactly (as decimals, the same in any order: an aggregate's extra.exact, which
// each dialect writes). One that compares a sum with a constant is left as it is. The relation of
// an EXISTS is read as any other (a table filter comparing two measures: DuckDB's plan keeps it).
import { kids, scalarsOf, existsOf } from './decorrelate.js';

const COMPARE = new Set(['eq', 'ne', 'lt', 'le', 'gt', 'ge', 'key']);
const FLOAT = new Set(['sum', 'avg']);
// Rounding/truncation functions are discontinuous at half/integer boundaries, where floating-point
// addition order can flip a tie (e.g. 569694.5500000003 vs 569694.5499999991 under ROUND(..., 1)).
const ROUND_FN = new Set(['round', 'floor', 'ceil', 'trunc']);
const ROUND_WRAP = new Set(['round', 'floor', 'ceil', 'trunc', 'sign']);

export function exact(root) {
  // What makes each column: an aggregate's, or the columns an expression or a pick reads.
  const made = new Map();
  const exprOf = new Map();
  const seen = new Set();
  const index = r => {
    if (seen.has(r)) return;
    seen.add(r);
    kids(r).forEach(index);
    for (const x of scalarsOf(r)) existsOf(x).forEach(index);
    switch (r.k) {
      case 'aggregate':
        r.aggs.forEach(a => made.set(a.col, { agg: a }));
        r.keys.forEach(k => { if (!(k.expr.k === 'ref' && k.expr.col === k.col)) { made.set(k.col, { reads: refs(k.expr) }); exprOf.set(k.col, k.expr); } });
        break;
      case 'project':
        // Skip identity pass-through projections (`{ col: c, expr: ref(c) }`) so they never
        // overwrite an inner aggregate producer with a self-loop `c -> c`.
        r.items.forEach(i => { if (!(i.expr.k === 'ref' && i.expr.col === i.col)) { made.set(i.col, { reads: refs(i.expr) }); exprOf.set(i.col, i.expr); } });
        break;
      case 'shared': index(r.def.rel); r.cols.forEach((c, i) => made.set(c, { reads: [r.picks[i]] })); break;
      case 'union': r.cols.forEach((c, i) => made.set(c, { reads: r.picks.map(p => p[i]) })); break;
    }
  };
  for (const d of root.defs ?? []) index(d.rel);
  index(root.src);

  // The floating-point sums a value reads, through the columns it reads.
  // deep: also walk into an aggregate's argument (inner pre-aggregated sums from belowJoins/rollUp).
  const sums = (x, deep = false, out = new Set(), at = new Set()) => {
    for (const c of refs(x)) {
      const stack = [c];
      while (stack.length) {
        const col = stack.pop();
        if (at.has(col)) continue;
        at.add(col);
        const m = made.get(col);
        if (!m) continue;
        if (m.agg) {
          if (FLOAT.has(m.agg.fn) && (m.agg.extra?.t ?? col.t) === 'double') out.add(m.agg);
          if (deep && m.agg.arg) stack.push(...refs(m.agg.arg));
        } else stack.push(...m.reads);
      }
    }
    return out;
  };
  const setExact = g => { g.extra = { ...g.extra, t: g.extra?.t ?? g.col.t, exact: true }; };
  // Float sums also read outside rounding/truncation functions (e.g. returned raw or compared
  // directly to a constant like 0.1 + 0.2 = 0.3) must keep IEEE-754 addition semantics.
  const nonRound = new Set(), nrSeen = new Set();
  const markNonRoundCol = col => {
    if (nrSeen.has(col)) return;
    nrSeen.add(col);
    const m = made.get(col);
    if (!m) return;
    if (m.agg) {
      if (FLOAT.has(m.agg.fn) && (m.agg.extra?.t ?? col.t) === 'double') nonRound.add(m.agg);
      if (m.agg.arg) markNonRound(m.agg.arg);
    } else if (exprOf.has(col)) {
      markNonRound(exprOf.get(col));
    } else {
      m.reads.forEach(markNonRoundCol);
    }
  };
  const markNonRound = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'pop' && x.op === 'call' && ROUND_WRAP.has(x.name)) return;
    if (x.k === 'ref') { markNonRoundCol(x.col); return; }
    if (x.k === 'case') { x.w.forEach(([c, v]) => { markNonRound(c); markNonRound(v); }); markNonRound(x.e); return; }
    if (Array.isArray(x.a)) x.a.forEach(markNonRound);
  };
  const roundCandidates = new Set();
  const mark = x => walk(x, y => {
    if (y.k === 'pop' && y.op === 'call' && ROUND_FN.has(y.name) && y.a.length >= 1) {
      const shallow = sums(y.a[0], false), deep = sums(y.a[0], true);
      if (deep.size > shallow.size) for (const g of deep) setExact(g);
      else for (const g of deep) roundCandidates.add(g);
      return;
    }
    if ((y.k !== 'pop' && y.k !== 'op') || !COMPARE.has(y.op) || y.a.length !== 2) return;
    const a = sums(y.a[0], true), b = sums(y.a[1], true);
    if (!a.size || !b.size) return;
    for (const g of [...a, ...b]) setExact(g);
  });
  const done = new Set();
  const visit = r => {
    if (done.has(r)) return;
    done.add(r);
    kids(r).forEach(visit);
    for (const x of scalarsOf(r)) existsOf(x).forEach(visit);
    if (r.k === 'shared') visit(r.def.rel);
    scalarsOf(r).forEach(mark);
    if (r.k === 'select' || r.k === 'join') scalarsOf(r).forEach(markNonRound);
    // A ranking (TOPN's ties, RANK's) compares the values it orders by: each of their sums exact.
    if (r.k === 'window') for (const f of r.fns) for (const o of f.order) for (const g of sums(o.expr, true)) setExact(g);
  };
  for (const d of root.defs ?? []) visit(d.rel);
  visit(root.src);
  for (const i of root.items ?? []) markNonRound(i.expr);
  for (const o of root.order ?? []) markNonRound(o.expr);
  for (const g of roundCandidates) if (!nonRound.has(g)) setExact(g);
  // Explicit ORDER BY keys on a float sum can tie and be broken by secondary keys: sum exact.
  for (const o of root.order ?? []) if (o.explicit) for (const g of sums(o.expr, true)) setExact(g);
  keepDecimals(root);
  return root;
}

// An exact sum that another exact sum adds up (a fact grouped by its keys, then by a dimension's)
// stays the decimal it is (extra.keep), a double where anything else reads it. Made a double and a
// decimal again between the two, it can lose its last digit, and equal the same rows added at once
// no more: a value ranked below itself.
function keepDecimals(root) {
  const isExact = a => (a.fn === 'sum' || a.fn === 'avg') && a.extra?.exact && a.extra.t === 'double';
  // Each column's names (a projection's or a use's of it), what reads it, and those read whole.
  const names = new Map(), readers = new Map(), whole = new Set(), added = new Set(), inner = [], seen = new Set();
  const put = (map, k, v) => { if (map.has(k)) map.get(k).push(v); else map.set(k, [v]); };
  const reads = x => {
    walk(x, y => { if (y.k === 'ref') put(readers, y.col, y); });
    existsOf(x).forEach(visit);
  };
  const visit = r => {
    if (seen.has(r)) return;
    seen.add(r);
    kids(r).forEach(visit);
    if (r.k === 'project') {
      for (const i of r.items) if (i.expr.k !== 'ref') reads(i.expr); else if (i.expr.col !== i.col) put(names, i.expr.col, i.col);
    } else if (r.k === 'shared') {
      visit(r.def.rel);
      r.cols.forEach((c, i) => put(names, r.picks[i], c));
    } else if (r.k === 'aggregate') {
      r.keys.forEach(k => reads(k.expr));
      for (const a of r.aggs) {
        if (a.fn === 'sum' && isExact(a) && !a.extra.order?.length) inner.push(a);
        if (isExact(a) && a.arg.k === 'ref') added.add(a.arg.col); else if (a.arg) reads(a.arg);
        for (const x of [a.extra?.delim, a.extra?.k, ...(a.extra?.order ?? []).map(o => o.expr)]) if (x) reads(x);
      }
    } else {
      if (r.k === 'distinct') r.cols.forEach(c => whole.add(c));
      if (r.k === 'union') r.picks.flat().forEach(c => whole.add(c));
      scalarsOf(r).forEach(reads);
    }
  };
  for (const d of root.defs ?? []) visit(d.rel);
  visit(root.src);
  for (const x of [...(root.items ?? []), ...(root.order ?? [])]) reads(x.expr);
  for (const a of inner) {
    const cols = new Set([a.col]);
    for (const c of cols) for (const n of names.get(c) ?? []) cols.add(n);
    if (![...cols].some(c => added.has(c)) || [...cols].some(c => whole.has(c))) continue;
    a.extra = { ...a.extra, keep: true };
    for (const c of cols) for (const x of readers.get(c) ?? []) {
      if (x.k !== 'ref') continue;
      const { col, t, nn } = x;
      delete x.col;
      Object.assign(x, { k: 'pop', op: 'cast', to: 'double', a: [{ k: 'ref', col, t, nn }] });
    }
  }
}
function walk(x, f) {
  if (!x || typeof x !== 'object') return;
  f(x);
  if (x.k === 'case') { x.w.forEach(([c, v]) => { walk(c, f); walk(v, f); }); walk(x.e, f); return; }
  if (Array.isArray(x.a)) x.a.forEach(y => walk(y, f));
}
function refs(x) {
  const out = [];
  walk(x, y => { if (y.k === 'ref') out.push(y.col); });
  return out;
}

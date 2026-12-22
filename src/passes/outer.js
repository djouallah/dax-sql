// Outer joins and cross joins, for every engine. Classic rewrites, each giving the same rows:
//
// - A filter that rejects the rows whose right side is all NULL (the measures of a
//   SUMMARIZECOLUMNS' groups, a row kept when one is not blank) over a left join: the join is
//   an inner join (the rows it adds, NULL on the right, are the ones the filter drops).
// - An inner join of a cross join X × Y with G, on conditions between X and G and between Y and
//   G: (X ⋈ G) ⋈ Y, each side matched on its own keys (the groups of two tables' columns
//   crossed, then matched to the measures' grouping: the cross product never made).
// - A count of rows > 0 (a correlated EXISTS, unnested) where the join left only rows that have
//   one: no condition. (One over a join, the `last` time only: the groupings below a join that
//   passes/rollup.js makes of it are another measure's too.)
import * as P from '../plan.js';
import { mapKids, mapScalars } from './decorrelate.js';

export function outer(root, last = false) {
  const memo = new WeakMap();
  const S = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') {
      const rel = O(x.rel);
      if (isEmptyRel(rel)) return P.FALSE;
      return rel === x.rel ? x : { ...x, rel };
    }
    if (x.k === 'case') {
      const nw = [], e = S(x.e);
      for (const [c, v] of x.w) {
        const sc = S(c), sv = S(v);
        if (sc.k === 'pop' && sc.op === 'false' && !hasError(sv)) continue;
        if (sc.k === 'pop' && sc.op === 'true' && !nw.length) return sv;
        nw.push([sc, sv]);
      }
      return nw.length ? { ...x, w: nw, e } : e;
    }
    if (x.k === 'pop') {
      const a = x.a.map(S);
      if (x.op === 'not' && a[0].k === 'pop') {
        if (a[0].op === 'false') return P.TRUE;
        if (a[0].op === 'true') return P.FALSE;
        if (a[0].op === 'not') return a[0].a[0];
      }
      // (A row's key matched twice, once bound to the rows' own: that column to itself.)
      if (x.op === 'key' && a[0].k === 'ref' && a[0].col === a[1].col) return P.TRUE;
      if (x.op === 'and') {
        if (a.some(y => y.k === 'pop' && y.op === 'false') && a.every(y => !hasError(y))) return P.FALSE;
        const kept = a.filter(y => !(y.k === 'pop' && y.op === 'true'));
        if (!kept.length) return P.TRUE;
        return kept.length === 1 ? kept[0] : { ...x, a: kept };
      }
      if (x.op === 'or') {
        if (a.some(y => y.k === 'pop' && y.op === 'true') && a.every(y => !hasError(y))) return P.TRUE;
        const kept = a.filter(y => !(y.k === 'pop' && y.op === 'false'));
        if (!kept.length) return P.FALSE;
        return kept.length === 1 ? kept[0] : { ...x, a: kept };
      }
      return { ...x, a };
    }
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(S) };
    return x;
  };
  const O = orig => {
    if (memo.has(orig)) return memo.get(orig);
    let r = mapScalars(mapKids(orig, O), S), res = r;
    // Reassociate (A × B) ⟕ C when C's ON only touches A or only touches B, so C joins the small
    // matching side before the cross join (e.g. (months × sales) ⟕ month_ends -> (months ⟕ month_ends) × sales).
    if (r.k === 'join' && r.kind === 'left' && r.left.k === 'join' && r.left.kind === 'cross' && r.on && !hasExists(r.on)) {
      const A = new Set(r.left.left.cols), B = new Set(r.left.right.cols), rs = [...refs(r.on)];
      if (!rs.some(col => A.has(col))) res = P.join('cross', r.left.left, O(P.join('left', r.left.right, r.right, r.on)));
      else if (!rs.some(col => B.has(col))) res = P.join('cross', O(P.join('left', r.left.left, r.right, r.on)), r.left.right);
    } else if (r.k === 'select') {
      // The left joins below a filter (through projections, filters and inner joins) whose added
      // rows it drops.
      const src = inner(r.src, r.pred), cs = conjuncts(r.pred), left = cs.filter(c => c.op !== 'true' && !counted(c, src, last));
      if (!left.length) { memo.set(orig, src); return src; }
      const sel = src === r.src && left.length === cs.length ? r : { ...r, src, pred: P.and(left), cols: src.cols };
      // Over an inner or cross join (or one just made so): its condition (no EXISTS in it).
      res = sel.src.k === 'join' && (sel.src.kind === 'inner' || sel.src.kind === 'cross') && !hasExists(sel.pred)
        ? uncross(P.join('inner', sel.src.left, sel.src.right, sel.src.on ? P.and([sel.src.on, sel.pred]) : sel.pred))
        : sel;
    } else if (r.k === 'join' && r.kind === 'inner') res = uncross(r);
    memo.set(orig, res);
    memo.set(res, res);
    return res;
  };
  for (const d of root.defs ?? []) d.rel = O(d.rel);
  return { ...root, src: O(root.src) };
}

// Whether every row of r has a count > 0: a grouping's COUNT(*) (of a key, one row at least), with
// no left join above it to add a row without.
function counted(c, r, last) {
  if (c.k !== 'pop' || c.op !== 'gt' || c.a[1].k !== 'lit' || c.a[1].v !== 0) return false;
  let x = c.a[0];
  for (;;) {
    if (x.k === 'pop' && x.op === 'coalesce') x = x.a[0];
    if (x.k !== 'ref' || !r.cols.includes(x.col)) return false;
    const { col } = x;
    switch (r.k) {
      case 'aggregate': return r.keys.length > 0 && !r.sets && (last || r.src.k !== 'join') && r.aggs.some(a => a.col === col && a.fn === 'count_star');
      case 'project': x = r.items.find(i => i.col === col).expr; r = r.src; break;
      case 'select': case 'distinct': case 'window': r = r.src; break;
      case 'join': {
        const mine = r.left.cols.includes(col);
        if (!mine && r.kind === 'left') return false;
        r = mine ? r.left : r.right;
        break;
      }
      default: return false;
    }
  }
}

// r with the left joins whose added rows the condition `pred` over r's columns drops made inner.
// (The condition read through a projection is its items' expressions: through many, a column
// read twice in each, it doubles each time; past BUDGET nodes the joins below are left as they
// are, which is always right: a rewrite not made.)
const BUDGET = 20000;
function inner(r, pred) {
  switch (r.k) {
    case 'project': {
      const through = put(pred, new Map(r.items.map(i => [i.col, i.expr])), { left: BUDGET });
      if (through === null) return r;
      const src = inner(r.src, through);
      return src === r.src ? r : { ...r, src };
    }
    case 'select': {
      const src = inner(r.src, P.and([pred, r.pred]));
      return src === r.src ? r : { ...r, src, cols: src.cols };
    }
    case 'join': {
      const p = r.on ? P.and([pred, r.on]) : pred;
      // A left join that stays one keeps every row of its left: its condition filters none of them.
      if (r.kind === 'left' && !rejectsNull(pred, new Set(r.right.cols))) {
        const left = inner(r.left, pred);
        return left === r.left ? r : { ...r, left, cols: [...left.cols, ...r.right.cols] };
      }
      const left = inner(r.left, p), right = inner(r.right, p);
      if (r.kind !== 'left' && left === r.left && right === r.right) return r;
      return uncross(P.join(r.kind === 'left' ? 'inner' : r.kind, left, right, r.on));
    }
  }
  return r;
}

// (X × Y) ⋈ G on conditions between X and G and between Y and G -> (X ⋈ G) ⋈ Y (and G on
// the left, the same); again for what X is a cross join of.
function uncross(j) {
  if (j.k !== 'join' || j.kind !== 'inner' || !j.on) return j;
  // A condition's terms that read one side only, a cross join there: that cross join's condition
  // (an inner join filters its sides by them).
  for (const side of ['left', 'right']) {
    let c = j[side];
    // (A × B) ⟕ G on B's and G's columns only is A × (B ⟕ G): its columns in the same order.
    if (c.k === 'join' && c.kind === 'left' && c.left.k === 'join' && c.left.kind === 'cross' && c.on) {
      const A = new Set(c.left.left.cols);
      if (![...refs(c.on)].some(col => A.has(col))) c = P.join('cross', c.left.left, P.join('left', c.left.right, c.right, c.on));
    }
    // An inner join on this side: the terms that read its columns only, its condition too.
    if (c.k === 'join' && c.kind === 'inner') {
      const S = new Set(c.cols), cs = conjuncts(j.on);
      const mine = cs.filter(t => { const f = refs(t); return f.size > 0 && !hasExists(t) && [...f].every(col => S.has(col)); });
      if (!mine.length) continue;
      const rest = cs.filter(t => !mine.includes(t));
      const below = uncross(P.join('inner', c.left, c.right, P.and([...conjuncts(c.on), ...mine])));
      const on = rest.length ? P.and(rest) : P.TRUE;
      return uncross(side === 'left' ? P.join('inner', below, j.right, on) : P.join('inner', j.left, below, on));
    }
    // Single-side predicates pushed onto a leaf/filtered/left-join side of an inner join (e.g.
    // filtering a small dimension table before joining a large fact table).
    if (c.k !== 'join' || c.kind === 'left') {
      const S = new Set(c.cols), cs = conjuncts(j.on);
      const mine = cs.filter(t => { const f = refs(t); return f.size > 0 && !hasExists(t) && !hasError(t) && [...f].every(col => S.has(col)); });
      if (mine.length) {
        const rest = cs.filter(t => !mine.includes(t));
        let below;
        if (c.k === 'select') below = P.select(c.src, P.and([...conjuncts(c.pred), ...mine]));
        else if (c.k === 'join' && c.kind === 'left') {
          const pred = P.and(mine), pushed = inner(c, pred);
          below = pushed.k === 'join' && pushed.kind === 'inner'
            ? uncross(P.join('inner', pushed.left, pushed.right, pushed.on ? P.and([pushed.on, pred]) : pred))
            : P.select(pushed, pred);
        } else below = P.select(c, P.and(mine));
        const out = rest.length
          ? (side === 'left' ? P.join('inner', below, j.right, P.and(rest)) : P.join('inner', j.left, below, P.and(rest)))
          : (side === 'left' ? P.join('cross', below, j.right) : P.join('cross', j.left, below));
        return out.kind === 'inner' ? uncross(out) : out;
      }
    }
    if (c.k !== 'join' || c.kind !== 'cross') continue;
    const S = new Set(c.cols), O = new Set(c.left.cols), Q = new Set(c.right.cols);
    const cs = conjuncts(j.on);
    const mine = cs.filter(t => { const f = refs(t); return f.size > 0 && [...f].every(col => S.has(col)) && [...f].some(col => O.has(col)) && [...f].some(col => Q.has(col)); });
    if (!mine.length) continue;
    const rest = cs.filter(t => !mine.includes(t));
    const joined = uncross(P.join('inner', c.left, c.right, P.and(mine)));
    const out = side === 'left' ? P.join('inner', joined, j.right, rest.length ? P.and(rest) : P.TRUE) : P.join('inner', j.left, joined, rest.length ? P.and(rest) : P.TRUE);
    return uncross(out);
  }
  const flip = j.right.k === 'join' && j.right.kind === 'cross' && !(j.left.k === 'join' && j.left.kind === 'cross');
  const cross = flip ? j.right : j.left, g = flip ? j.left : j.right;
  if (cross.k !== 'join' || cross.kind !== 'cross') return j;
  const X = new Set(cross.left.cols), Y = new Set(cross.right.cols), G = new Set(g.cols);
  const cs = conjuncts(j.on);
  const within = (c, ...sides) => { const f = refs(c); return [...f].every(col => sides.some(s => s.has(col))); };
  const touches = (c, s) => [...refs(c)].some(col => s.has(col));
  const xg = cs.filter(c => within(c, X, G) && touches(c, X) && touches(c, G));
  const yg = cs.filter(c => within(c, Y, G) && touches(c, Y) && touches(c, G));
  if (!xg.length || !yg.length || cs.some(c => touches(c, X) && touches(c, Y))) return j;
  const innerConds = cs.filter(c => within(c, X, G));
  const inside = uncross(P.join('inner', cross.left, g, P.and(innerConds)));
  return uncross(P.join('inner', inside, cross.right, P.and(cs.filter(c => !innerConds.includes(c)))));
}

// Whether a condition is false or unknown when the columns `nulls` are all NULL (the rows a left
// join adds): the condition evaluated with them NULL, three-valued.
function rejectsNull(x, nulls) {
  if (x.k === 'pop' && x.op === 'and') return x.a.some(y => rejectsNull(y, nulls));
  if (x.k === 'pop' && x.op === 'or') return x.a.every(y => rejectsNull(y, nulls));
  const v = ev(x, nulls);
  return v === null || v === false;
}

// Functions NULL when an argument is (SQL's strict ones).
export const STRICT = new Set(['round', 'abs', 'sign', 'floor', 'ceil', 'trunc', 'power', 'mod', 'idiv', 'log10', 'upper', 'lower',
  'length', 'substring', 'substring_from', 'left', 'right', 'trim', 'replace', 'strpos', 'add_days', 'add_months', 'add_microseconds',
  'date_diff_day', 'date_diff_month', 'date_diff_microsecond', 'date_trunc_year', 'date_trunc_quarter', 'date_trunc_month',
  'extract_year', 'extract_quarter', 'extract_month', 'extract_day', 'extract_hour', 'extract_minute', 'extract_second', 'extract_dow']);
const ARITH = { add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, div: (a, b) => (b === 0 ? undefined : a / b) };
const CMP = { eq: (a, b) => a === b, ne: (a, b) => a !== b, lt: (a, b) => a < b, le: (a, b) => a <= b, gt: (a, b) => a > b, ge: (a, b) => a >= b };
// A scalar's value with the columns `nulls` NULL: null, a constant, or undefined (not known).
function ev(x, nulls) {
  if (!x || typeof x !== 'object') return undefined;
  if (x.k === 'lit') return x.v;
  if (x.k === 'ref') return nulls.has(x.col) ? null : undefined;
  // CASE: the branch taken; where a condition is not known, NULL when every branch it could take is.
  if (x.k === 'case') {
    const could = [];
    for (const [c, v] of x.w) {
      const t = ev(c, nulls);
      if (t === true) { could.push(ev(v, nulls)); return could.every(u => u === null) ? null : could.length === 1 ? could[0] : undefined; }
      if (t === undefined) could.push(ev(v, nulls));
    }
    could.push(ev(x.e, nulls));
    return could.every(u => u === null) ? null : could.length === 1 ? could[0] : undefined;
  }
  if (x.k !== 'pop') return undefined;
  const A = () => x.a.map(y => ev(y, nulls));
  switch (x.op) {
    case 'true': return true;
    case 'false': return false;
    case 'notnull': { const v = ev(x.a[0], nulls); return v === undefined ? undefined : v !== null; }
    case 'isnull': { const v = ev(x.a[0], nulls); return v === undefined ? undefined : v === null; }
    case 'not': { const v = ev(x.a[0], nulls); return v === null || v === undefined ? v : !v; }
    case 'and': { const v = A(); if (v.some(t => t === false)) return false; if (v.some(t => t === undefined)) return undefined; return v.some(t => t === null) ? null : true; }
    case 'or': { const v = A(); if (v.some(t => t === true)) return true; if (v.some(t => t === undefined)) return undefined; return v.some(t => t === null) ? null : false; }
    case 'coalesce': { for (const y of x.a) { const v = ev(y, nulls); if (v === undefined) return undefined; if (v !== null) return v; } return null; }
    // NULLIF(a, b): NULL when a is, or when both are known and equal (NULLIF(COALESCE(count, 0), 0)
    // of a row a left join adds: a count over no rows, a blank).
    case 'nullif': {
      const [a, b] = A();
      if (a === null) return null;
      if (a === undefined || b === undefined) return undefined;
      return b !== null && a === b ? null : a;
    }
    // (A cast of a value is another value: CAST(0 AS VARCHAR) is '0', never 0; only NULL stays.)
    case 'cast': { const v = ev(x.a[0], nulls); return v === null ? null : undefined; }
    case 'neg': { const v = ev(x.a[0], nulls); return v === null ? null : v === undefined ? undefined : -v; }
    case 'call': { if (!STRICT.has(x.name)) return undefined; return A().some(v => v === null) ? null : undefined; }
    case 'in': { const v = ev(x.a[0], nulls); return v === null ? null : undefined; }
  }
  if (ARITH[x.op] || CMP[x.op]) {
    const v = A();
    if (v.some(t => t === null)) return null;
    if (v.some(t => t === undefined || typeof t !== 'number' && typeof t !== 'string')) return undefined;
    if (typeof v[0] === 'string' && typeof v[1] === 'string' && x.op !== 'eq' && x.op !== 'ne') {
      // Only empty-string order is collation-independent: '' is strictly less than every non-empty string.
      if (v[0] !== '' && v[1] !== '') return undefined;
    }
    return (ARITH[x.op] ?? CMP[x.op])(v[0], v[1]);
  }
  return undefined;
}
// Whether relation r provably emits zero rows (e.g. realBlankPasses `WHERE col IS NULL AND col = 'X'`).
function isEmptyRel(r) {
  if (!r) return false;
  if (r.k === 'values') return r.rows.length === 0;
  if (r.k === 'project' || r.k === 'distinct') return isEmptyRel(r.src);
  if (r.k === 'join') return isEmptyRel(r.left) || (r.kind !== 'left' && isEmptyRel(r.right));
  if (r.k === 'select') {
    if (isEmptyRel(r.src)) return true;
    if (hasError(r.pred)) return false;
    const nulls = new Set();
    for (const c of conjuncts(r.pred)) {
      if (c.k === 'pop' && c.op === 'isnull' && c.a[0]?.k === 'ref') nulls.add(c.a[0].col);
    }
    const v = ev(r.pred, nulls);
    return v === false || v === null;
  }
  return false;
}
const conjuncts = x => (x.k === 'pop' && x.op === 'and' ? x.a.flatMap(conjuncts) : [x]);
function refs(x, out = new Set()) {
  if (!x || typeof x !== 'object') return out;
  if (x.k === 'ref') out.add(x.col);
  if (x.k === 'case') { x.w.forEach(([c, v]) => { refs(c, out); refs(v, out); }); refs(x.e, out); }
  if (Array.isArray(x.a)) x.a.forEach(y => refs(y, out));
  return out;
}
// A scalar with the columns of `m` as their values, or null when it would be more than `n.left`
// nodes.
function put(x, m, n) {
  try { return putIn(x, m, n); } catch (e) { if (e === PAST) return null; throw e; }
}
const PAST = Symbol('past the budget');
function putIn(x, m, n) {
  if (!x || typeof x !== 'object') return x;
  if (--n.left < 0) throw PAST;
  if (x.k === 'ref') {
    if (!m.has(x.col)) return x;
    const v = m.get(x.col);
    n.left -= size(v, n.left);
    if (n.left < 0) throw PAST;
    return v;
  }
  if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [putIn(c, m, n), putIn(v, m, n)]), e: putIn(x.e, m, n) };
  if (Array.isArray(x.a)) return { ...x, a: x.a.map(y => putIn(y, m, n)) };
  return x;
}
// A scalar's nodes, counted up to one past `most`.
function size(x, most) {
  let k = 0;
  const go = y => {
    if (!y || typeof y !== 'object' || k > most) return;
    k++;
    if (y.k === 'case') { y.w.forEach(([c, v]) => { go(c); go(v); }); go(y.e); } else if (Array.isArray(y.a)) y.a.forEach(go);
  };
  go(x);
  return k;
}
function hasExists(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'exists') return true;
  if (x.k === 'case') return x.w.some(([c, v]) => hasExists(c) || hasExists(v)) || hasExists(x.e);
  return Array.isArray(x.a) && x.a.some(hasExists);
}
function hasError(x) {
  if (!x || typeof x !== 'object') return false;
  if ((x.k === 'pop' || x.k === 'fn') && (x.op === 'error' || x.name === 'error')) return true;
  if (x.k === 'case') return x.w.some(([c, v]) => hasError(c) || hasError(v)) || hasError(x.e);
  return Array.isArray(x.a) && x.a.some(hasError);
}

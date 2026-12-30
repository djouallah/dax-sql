// Standard scalars: DAX's operators and functions, which hold DAX's rules (a blank compared as
// 0, a blank plus a blank is blank, DIVIDE's zero), as the standard operators any engine has:
// comparisons, + - * /, AND OR NOT, IN, IS NULL, COALESCE, NULLIF, CASE, CAST, and standard
// functions under standard names (power, round, upper, length, substring, extract_year,
// add_days, date_trunc, …). What standard SQL has no one function for is defined as standard
// functions (text.js: a number or a date as text, COMBINEVALUES, SUBSTITUTE's instance, text as
// a date, UNICODE); FORMAT is a named function of the plan's that each dialect writes
// (format_number, format_date).
import * as P from '../plan.js';
import { semantic, unsupported } from '../errors.js';
import { mapKids, mapScalars } from './decorrelate.js';
import { clone } from './clone.js';
import { definitions, refsIn } from './text.js';
import { financialArgs } from '../functions/financial.js';
import { cultureNamed } from '../format.js';

// A value a definition reads more than once (text.js): bound, a column of a projection below the
// relation whose scalars read it (one projection for each depth of them); where no relation is
// in hand (a join's condition, a row of constants), written where it is read.
let lets = null;
let inTry = 0;      // inside IFERROR or ISERROR: a value that holds an error not bound (they split it)
let inBranch = null;   // wrap a binding in the CASE branches that select it
// The columns bound for one branch's rows, blank on the others: what reads them is that branch's too.
const branchCols = new WeakSet();
const ofBranch = x => mayRaise(x) || [...refsIn(x)].some(c => branchCols.has(c));
const inside = branch => { let b = inBranch; while (b && b !== branch) b = b.outer; return b === branch; };
let seen = null;   // the scalars of this relation already written (a value read twice is bound the second time)
function bind(expr, name = 'v') {
  // (Not a value that holds DAX's error: IFERROR splits the value from its errors, which a
  // column bound below would hide.)
  if (!lets || expr.k === 'ref' || expr.k === 'lit' || (inTry && holdsError(expr))) return expr;
  const local = inBranch && ofBranch(expr);
  if (inBranch && mayRaise(expr)) expr = inBranch(expr);
  const reads = refsIn(expr);
  const layer = 1 + Math.max(0, ...lets.filter(l => reads.has(l.col)).map(l => l.layer));
  const col = P.newCol(name, expr.t ?? 'string', { nn: !!expr.nn });
  lets.push({ col, expr, layer });
  if (local) branchCols.add(col);
  return P.ref(col);
}
const DEF = definitions(bind);
// The relations whose scalars are of a row of their input.
const SCOPED = new Set(['select', 'project', 'aggregate', 'window', 'output']);
const same = cols => cols.map(c => ({ col: c, expr: P.ref(c) }));
// r's input with the bound values as its columns, each depth a projection.
function hoist(r, out, bound) {
  let src = out.src;
  const depth = Math.max(...bound.map(l => l.layer));
  for (let k = 1; k <= depth; k++) src = P.projectAs(src, [...same(src.cols), ...bound.filter(l => l.layer === k).map(l => ({ col: l.col, expr: l.expr }))]);
  // A filter's and a window's own columns are their input's: the bound ones left out above.
  if (out.k === 'select') return P.projectAs({ ...out, src, cols: src.cols }, same(r.cols));
  if (out.k === 'window') return P.projectAs({ ...out, src, cols: [...src.cols, ...out.fns.map(f => f.col)] }, same(r.cols));
  return { ...out, src };
}

// `sqlText`: two constant texts are left for the engine to compare, by its collation.
let sqlText = false;
export function standard(root, o = {}) {
  sqlText = !!o.sqlText;
  try {
    for (const d of root.defs ?? []) d.rel = R(d.rel);
    return { ...R(root), defs: root.defs };
  } finally { sqlText = false; }
}

function R(r) {
  r = mapKids(r, R);
  const outer = lets, outerSeen = seen, outerBranch = inBranch;
  inBranch = null;
  lets = SCOPED.has(r.k) ? [] : null;
  seen = lets ? new Map() : null;
  let out;
  try {
    // (A filter's condition that is a number or a text, FILTER(t, [Value]): the condition it is read as.)
    if (r.k === 'select') { const p = L(r.pred, true); out = { ...r, pred: isNum(p.t) || p.t === 'string' ? bool(p, true) : p }; }
    else if (r.k === 'join' && r.on) out = { ...r, on: L(r.on, true) };
    // A value of two kinds is text, as DAX writes it (2000, not the engine's 2000.0): a column of
    // one given a number or a date (a calculation group's level whose item is a number, beside one
    // whose item is a text) holds it as text.
    else if (r.k === 'project') {
      out = { ...r, items: r.items.map(i => {
        const e = L(i.expr, false);
        return { ...i, expr: i.col.t === 'variant' && !['variant', 'string', 'blank'].includes(e.t) ? asText(e) : e };
      }) };
    } else out = mapScalars(r, x => L(x, false));
    if (lets?.length) out = hoist(r, out, lets);
  } finally { lets = outer; seen = outerSeen; inBranch = outerBranch; }
  return out.k === 'aggregate' ? aggregates(out) : out;
}

// DAX's aggregates as standard ones, and what DAX makes of them above the grouping: a count of
// no rows is blank (NULLIF), DISTINCTCOUNT counts the blank too, HASONEVALUE, a single value.
// A distinct count of several columns (COUNTROWS(DISTINCT(…)), DISTINCTCOUNT of a row): the
// distinct rows of those columns (δ), counted by the grouping's keys, joined back to its groups.
// A percentile: the values numbered in order by the grouping's keys (a column's blanks left out,
// an expression's first), the two around the rank k(n - 1) + 1 (INC) or k(n + 1) (EXC), and
// the value between them as the rank is; a rank outside 1..n an error (DAX's), no values blank.
const ROWS = new Set(['dcount', 'dcount0', 'dcountnb', 'hasone']);
const PCT = new Set(['pct_inc', 'pct_exc', 'pctx_inc', 'pctx_exc']);
function percentile(r, as) {
  const { rel: src, map } = clone(r.src);
  const re = x => subst(x, map);
  const a0 = as[0], x = re(a0.arg);
  const rows = a0.fn.startsWith('pct_') ? P.select(src, cond('notnull', [x])) : src;
  const base = P.project(rows, [...r.keys.map(c => ({ name: c.col.name, expr: re(c.expr) })), { name: 'x', expr: x },
    ...as.map((a, j) => ({ name: `k${j}`, expr: coalesce(re(a.extra.k), lit(0, 'int')) }))]);
  const keys = base.cols.slice(0, r.keys.length), [vx, ...vks] = base.cols.slice(r.keys.length).map(c => P.ref(c));
  const w = P.window(base, keys.map(c => P.ref(c)), [{ name: 'i', fn: 'row_number', order: [{ expr: vx, mode: 'plain' }] }, { name: 'n', fn: 'count', order: [] }]);
  const [i, n] = w.fns.map(f => P.ref(f.col));
  const outKeys = keys.map(c => ({ col: P.newCol(c.name, c.t), expr: P.ref(c) }));
  const nn = P.newCol('n', 'int');
  const aggs = [{ col: nn, fn: 'max', arg: n, extra: {} }], values = [];
  as.forEach((a, j) => {
    const vk = vks[j];
    const rank = a.fn.endsWith('_inc') ? pop('add', [pop('mul', [vk, pop('sub', [n, lit(1, 'int')], 'int')], 'double'), lit(1, 'int')], 'double') : pop('mul', [vk, pop('add', [n, lit(1, 'int')], 'int')], 'double');
    const at = d => caseOf([[cond('eq', [i, pop('add', [call('floor', [rank], 'double'), lit(d, 'int')], 'double')]), vx]], lit(null, x.t), x.t);
    const [rr, lo, hi] = ['rank', 'lo', 'hi'].map(nm => P.newCol(nm, 'double'));
    aggs.push({ col: rr, fn: 'max', arg: rank, extra: {} }, { col: lo, fn: 'max', arg: at(0), extra: {} }, { col: hi, fn: 'max', arg: at(1), extra: {} });
    const R = P.ref(rr), low = coalesce(P.ref(lo), lit(0, 'int'));
    // A rank outside 1..n: DAX's error.
    const range = a.fn.endsWith('_inc') ? 'PERCENTILE.INC: k must lie in 0..1' : 'PERCENTILE.EXC: k must lie in 1/(n + 1)..n/(n + 1)';
    values.push(caseOf([
      [cond('isnull', [P.ref(nn)]), lit(null, a.col.t)],
      [cond('or', [cond('lt', [R, lit(1, 'int')]), cond('gt', [R, P.ref(nn)])]), error(range, a.col.t)],
      [cond('eq', [R, call('floor', [R], 'double')]), P.ref(lo)],
    ], pop('add', [low, pop('mul', [pop('sub', [R, call('floor', [R], 'double')], 'double'), pop('sub', [P.ref(hi), low], 'double')], 'double')], 'double'), a.col.t));
  });
  return { rel: P.aggregate(w, outKeys, aggs), keys: outKeys, values };
}
// Percentiles of the same values (their argument the same, blanks kept or not alike): one window,
// one grouping, whatever their k.
const sameValues = a => `${a.fn.startsWith('pct_')}|${JSON.stringify(a.arg, (k, v) => (k === 'col' && v && typeof v === 'object' && 'id' in v ? v.id : k === 'lineage' || k === 'table' ? undefined : v))}`;

function aggregates(r) {
  const tuples = r.aggs.filter(a => (ROWS.has(a.fn) && a.arg?.k === 'fn' && a.arg.name === 'row') || PCT.has(a.fn));
  if (!tuples.length) return plainAggregates(r);
  const rest = plainAggregates({ ...r, aggs: r.aggs.filter(a => !tuples.includes(a)), cols: [...r.keys.map(k => k.col), ...r.aggs.filter(a => !tuples.includes(a)).map(a => a.col)] });
  // No keys and nothing else to aggregate: no rows of its own (not one row crossed with the parts:
  // one row crossed with R is R); the first part is the rows, the others crossed with it.
  let rel = !r.keys.length && rest.k === 'aggregate' && !rest.aggs.length ? null : rest;
  const cross = part => (rel ? P.join('cross', rel, part) : part);
  const vals = new Map();
  const pcts = new Map();
  for (const a of tuples.filter(a => PCT.has(a.fn))) {
    const k = sameValues(a);
    if (!pcts.has(k)) pcts.set(k, []);
    pcts.get(k).push(a);
  }
  for (const as of pcts.values()) {
    const p = percentile(r, as);
    rel = p.keys.length ? P.join('left', rel, p.rel, P.and(r.keys.map((k, i) => P.key(P.ref(k.col), P.ref(p.keys[i].col))))) : cross(p.rel);
    as.forEach((a, j) => vals.set(a.col, p.values[j]));
  }
  for (const a of tuples) {
    if (PCT.has(a.fn)) continue;
    const { rel: src, map } = clone(r.src);
    const re = x => subst(x, map);
    const items = [...r.keys.map(k => ({ name: k.col.name, expr: re(k.expr) })), ...a.arg.a.map((v, i) => ({ name: `c${i}`, expr: re(v) }))];
    const rows = P.distinct(P.project(src, items));
    const keys = r.keys.map((k, i) => ({ col: P.newCol(k.col.name, k.col.t), expr: P.ref(rows.cols[i]) }));
    const n = P.newCol('rows', 'int');
    const counted = P.aggregate(rows, keys, [{ col: n, fn: 'count_star', arg: null, extra: {} }]);
    rel = keys.length ? P.join('left', rel, counted, P.and(r.keys.map((k, i) => P.key(P.ref(k.col), P.ref(keys[i].col))))) : cross(counted);
    // A row is never blank: the count of distinct rows; over no rows, blank (HASONEVALUE: FALSE).
    const c = P.ref(n), zero = lit(0, 'int');
    vals.set(a.col, a.fn === 'hasone' ? coalesce(cond('eq', [c, lit(1, 'int')]), lit(false, 'bool')) : a.fn === 'dcount0' ? coalesce(c, zero) : pop('nullif', [c, zero], 'int'));
  }
  return P.projectAs(rel, [...r.keys.map(k => ({ col: k.col, expr: P.ref(k.col) })), ...r.aggs.map(a => ({ col: a.col, expr: vals.get(a.col) ?? P.ref(a.col) }))]);
}
// A scalar reading the columns `map` names instead.
const subst = (x, map) => {
  if (!x || typeof x !== 'object') return x;
  if (x.k === 'ref') return map.has(x.col) ? P.ref(map.get(x.col)) : x;
  if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return { ...x, a: x.a.map(y => subst(y, map)) };
  if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [subst(c, map), subst(v, map)]), e: subst(x.e, map) };
  return x;
};

function plainAggregates(r) {
  const aggs = [], out = [];
  const agg = (fn, arg, t = 'int', extra = {}) => { const col = P.newCol(fn, t); aggs.push({ col, fn, arg, extra }); return P.ref(col); };
  const zero = lit(0, 'int'), one = lit(1, 'int');
  const blanks = x => caseOf([[cond('isnull', [x]), one]], zero, 'int');
  const nonzero = v => pop('nullif', [v, zero], 'int');
  for (const a of r.aggs) {
    const x = a.arg, n = aggs.length;
    let v = null;
    switch (a.fn) {
      case 'count0': v = agg('count_values', x); break;
      case 'count': v = nonzero(agg('count_values', x)); break;
      case 'countrows': v = nonzero(agg('count_star', null)); break;
      case 'dcount0': if (x.k !== 'fn') v = agg('count_distinct', x); break;
      case 'dcountnb': if (x.k !== 'fn') v = nonzero(agg('count_distinct', x)); break;
      case 'dcount': if (x.k !== 'fn') v = pop('add', [agg('count_distinct', x), agg('max', blanks(x))], 'int'); break;
      // A text's blanks and its empty texts (Power BI counts "" with them).
      case 'countblank': v = nonzero(agg('sum', x.t === 'string' ? caseOf([[cond('or', [cond('isnull', [x]), cond('eq', [x, lit('', 'string')])]), one]], zero, 'int') : blanks(x))); break;
      case 'hasone': if (x.k !== 'fn') v = coalesce(cond('eq', [pop('add', [agg('count_distinct', x), agg('max', blanks(x))], 'int'), one]), lit(false, 'bool')); break;
      case 'onlyone': v = caseOf([[cond('eq', [agg('count_star', null), one]), agg('min', x, a.col.t)]], lit(null, a.col.t), a.col.t); break;
      // Several values where one is expected: DAX's error.
      case 'single': v = caseOf([[cond('gt', [agg('count_star', null), one]), error(MANY, a.col.t)]], agg('min', x, a.col.t), a.col.t); break;
      case 'concat': aggs.push({ ...a, fn: 'string_agg' }); break;
      // RANKX's sum in a fixed order: the standard sum with its order (Substrait's sorts).
      case 'ordered_sum': aggs.push({ ...a, fn: 'sum' }); break;
    }
    if (v) out.push({ col: a.col, expr: v });
    else if (aggs.length === n) aggs.push(a);   // DAX's (a percentile, a count of several columns)
  }
  if (!out.length) return { ...r, aggs };
  const g = { ...r, aggs, cols: [...r.keys.map(k => k.col), ...aggs.map(a => a.col)] };
  const post = new Map(out.map(o => [o.col, o.expr]));
  return P.projectAs(g, [...r.keys.map(k => ({ col: k.col, expr: P.ref(k.col) })), ...r.aggs.map(a => ({ col: a.col, expr: post.get(a.col) ?? P.ref(a.col) }))]);
}

// --- the plan's standard operators -------------------------------------------------------
const lit = (v, t) => ({ k: 'lit', v, t, nn: v !== null });
// (A whole number worked out of constants is one: 12 months times -1, a month and one more.)
const FOLD = { add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, neg: a => -a };
const pop = (op, a, t, nn = false, extra = {}) => {
  if (t === 'int' && FOLD[op] && a.every(x => x.k === 'lit' && x.t === 'int' && Number.isSafeInteger(x.v))) {
    const v = FOLD[op](...a.map(x => x.v));
    if (Number.isSafeInteger(v)) return lit(v + 0, 'int');
  }
  return { k: 'pop', op, a, t, nn, ...extra };
};
const cond = (op, a) => pop(op, a, 'bool', true);
const call = (name, a, t, nn = false) => pop('call', a, t, nn, { name });
// DAX's runtime error: the query fails with the message.
const error = (msg, t) => call('error', [lit(msg, 'string')], t);
const RAISES = new WeakMap();
const mayRaise = x => {
  if (!x || typeof x !== 'object') return false;
  if (!RAISES.has(x)) RAISES.set(x, raises(x));
  return RAISES.get(x);
};
const raises = x => {
  if (x.k === 'pop' && x.op === 'call' && (x.name === 'error' || x.name === 'parse_number')) return true;
  if (x.k === 'case') return x.w.some(([c, v]) => mayRaise(c) || mayRaise(v)) || mayRaise(x.e);
  return Array.isArray(x.a) && x.a.some(mayRaise);
};
// A constant text as Power BI holds it (UTF-16 units), through LEFT, RIGHT and MID of constants;
// else undefined.
function utf16Of(x) {
  if (x?.k === 'lit') return typeof x.v === 'string' ? x.v : undefined;
  if (x?.k !== 'pop' || x.op !== 'call' || !x.a.slice(1).every(v => v.k === 'lit' && Number.isInteger(v.v))) return undefined;
  const s = utf16Of(x.a[0]), [n, m] = x.a.slice(1).map(v => v.v);
  if (s === undefined || n < 0 || m < 0) return undefined;
  if (x.name === 'left') return s.slice(0, n);
  if (x.name === 'right') return n ? s.slice(-n) : '';
  if (x.name === 'substring' && n >= 1) return s.substr(n - 1, m);
  return undefined;
}
const MANY = 'A table of multiple values was supplied where a single value was expected.';
const FIXED = 'DAX: the result of a conversion or arithmetic operation is too large or too small for a fixed decimal number';
const cast = (x, to) => pop('cast', [x], to, x.nn, { to });
const coalesce = (...a) => pop('coalesce', a, a.find(x => x.t && x.t !== 'blank')?.t ?? a[0].t, a.some(x => x.nn));
const caseOf = (w, e, t) => ({ k: 'case', w, e, t, nn: false });
const checkCurrency = (v, result) => caseOf([
  [cond('ge', [pop('sub', [call('abs', [v], v.t), lit(922337203685477, 'int')], v.t), lit(0.5808, 'double')]), error(FIXED, 'decimal')],
], result, 'decimal');
const isNum = t => t === 'int' || t === 'double' || t === 'decimal';
const isDate = t => t === 'datetime' || t === 'date';
// A blank's value where DAX compares it: the type's default.
const blankOf = t => (t === 'string' ? lit('', 'string') : t === 'bool' ? lit(false, 'bool') : isDate(t) ? lit('1899-12-30', 'datetime') : lit(0, 'int'));
const blankJs = t => (t === 'string' ? '' : t === 'bool' ? false : isDate(t) ? '1899-12-30' : 0);
const cmpJs = (o, a, b) => ({ eq: a === b, ne: a !== b, lt: a < b, le: a <= b, gt: a > b, ge: a >= b })[o];

// A scalar, lowered; `pred`: where it is a condition of a σ or a join (unknown keeps no row).
export function L(x, pred = false) {
  // The same node of the plan read again (a DAX variable used twice, itself made of such): the
  // second reading is a column bound once, not the expression written again.
  if (!seen || pred || (x.k !== 'op' && x.k !== 'fn' && x.k !== 'case')) return L0(x, pred);
  // (Read first in this branch or in one around it, whose rows take it anyway: bound for those rows.
  // One that is no branch's own, in any branch: FIXED's 38 of the number it writes.)
  const prior = seen.get(x);
  if (prior?.out && (inside(prior.branch) || !ofBranch(prior.out))) {
    const here = inBranch;
    inBranch = prior.branch;
    try { prior.ref ??= bind(prior.out, 'v'); } finally { inBranch = here; }
    return prior.ref;
  }
  const entry = { out: null, ref: null, branch: inBranch };
  seen.set(x, entry);
  entry.out = L0(x, pred);
  return entry.out;
}
function L0(x, pred) {
  switch (x.k) {
    case 'op': return op(x, pred);
    case 'fn': return fn(x);
    // Values of different kinds together (a number or a text): as text, as DAX writes them.
    case 'case': {
      const outer = inBranch, previous = [];
      // Share a raising value without evaluating it on a row that chose another arm: a value's rows
      // are those its test takes, a later test's (and the ELSE's) those no earlier test took.
      // (`outer`: the branch around it, a later test's the earlier test's: its rows are among them.)
      let around = outer;
      const branch = test => {
        const taken = [...previous];
        const guard = value => {
          const blank = lit(null, value.t), w = taken.map(c => [c, blank]);
          if (test) w.push([test, value]);
          const guarded = caseOf(w, test ? blank : value, value.t);
          return outer ? outer(guarded) : guarded;
        };
        guard.outer = around;
        return guard;
      };
      const within = (b, f) => { inBranch = b; try { return f(); } finally { inBranch = outer; } };
      const V = v => (x.nativeVariant ? call('dax_variant', [L(v)], 'variant', v.nn) : x.t === 'variant' ? asText(L(v)) : L(v));
      const C = c => { const p = L(c, true); return isNum(p.t) || p.t === 'string' ? bool(p, true) : p; };
      const w = x.w.map(([c, v]) => {
        if (previous.length) around = branch();
        const test = within(around, () => C(c)), value = within(branch(test), () => V(v));
        previous.push(test);
        return [test, value];
      });
      return { ...x, w, e: within(branch(), () => V(x.e)) };
    }
    case 'pop': return { ...x, a: x.a.map(a => L(a, pred && (x.op === 'and' || x.op === 'or'))) };
    case 'exists': return { ...x, rel: R(x.rel) };
  }
  return x;
}

// A whole number in arithmetic: 64 bits, as DAX computes.
const N = v => (v.t === 'int' && (v.k === 'lit' || v.k === 'ref') ? cast(v, 'int') : v);
// A value as a condition: blank is FALSE, a number is its being other than 0.
function bool(v, pred) {
  if (v.t === 'bool' || v.t === 'blank' || v.t === 'variant') return v.nn || pred ? v : coalesce(v, lit(false, 'bool'));
  if (isNum(v.t)) return cond('ne', [coalesce(v, lit(0, 'int')), lit(0, 'int')]);
  if (v.t === 'string') return textBool(v);
  // (A date is no condition: DAX's error, as the compiler gave it before the plan.)
  throw semantic(`a ${v.t} cannot be used as TRUE/FALSE`);
}
// A text as a condition, as Power BI reads one: true and false (in any case) themselves, a number
// its being other than 0, an empty text (and a blank) FALSE; any other text DAX's error, where
// it is computed (edges audit-text-condition-*).
function textBool(v) {
  const NUMBER = '^[-+]?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][-+]?[0-9]+)?$', NOT_BOOL = 'DAX: Cannot convert value of type Text to type True/False';
  const S = s => lit(s, 'string'), no = lit(false, 'bool');
  if (v.k === 'lit' && typeof v.v === 'string') {
    const s = v.v.toLowerCase();
    if (s === 'true' || s === 'false' || s === '') return lit(s === 'true', 'bool');
    return new RegExp(NUMBER).test(s) ? lit(Number(s) !== 0, 'bool') : error(NOT_BOOL, 'bool');
  }
  const t = bind(call('lower', [v.nn ? v : coalesce(v, S(''))], 'string'), 'bt');
  const isNumber = bind(cond('and', [cond('ne', [t, S('')]), cond('eq', [call('regexp_replace', [t, S(NUMBER), S('')], 'string'), S('')])]), 'bn');
  // (Cast only what is a number: an engine may compute a branch's constant it does not take.)
  const n = cast(caseOf([[isNumber, t]], lit(null, 'string'), 'string'), 'double');
  return caseOf([
    [cond('eq', [t, S('true')]), lit(true, 'bool')],
    [cond('or', [cond('eq', [t, S('false')]), cond('eq', [t, S('')])]), no],
    [isNumber, cond('ne', [n, lit(0, 'int')])],
  ], error(NOT_BOOL, 'bool'), 'bool');
}

// Whole numbers in arithmetic: 64 bits that wrap around, as Power BI's do (9223372036854775807 + 1
// is -9223372036854775808). Of constants, the constant it comes to.
const intLit = v => v?.k === 'lit' && v.t === 'int' && (typeof v.v === 'bigint' || Number.isSafeInteger(v.v));
const INT_OPS = { add: (a, b) => a + b, sub: (a, b) => a - b, mul: (a, b) => a * b, neg: a => -a };
function wrapped(o, args) {
  const n = BigInt.asIntN(64, INT_OPS[o](...args.map(v => BigInt(v.v))));
  return lit(n >= BigInt(Number.MIN_SAFE_INTEGER) && n <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(n) : n, 'int');
}

// Read only lowered constants: integer subexpressions have already wrapped in
// int64. Leave casts, blanks and errors we cannot fold to the engine.
function dayOffset(v) {
  if (intLit(v)) return Number(v.v);
  if (v.k === 'lit' && v.t === 'double' && typeof v.v === 'number') return v.v;
  if (v.k !== 'pop') return NaN;
  if (v.op === 'cast' && v.to === 'int' && intLit(v.a[0])) return Number(v.a[0].v);
  if (v.t !== 'double') return NaN;
  if (v.op === 'div') return dayOffset(v.a[0]) / dayOffset(v.a[1]);
  return FOLD[v.op] ? FOLD[v.op](...v.a.map(dayOffset)) : NaN;
}

function op(x, pred) {
  const keep = () => ({ ...x, a: x.a.map(a => L(a)) });
  const [l, right] = x.a.map(a => L(a, pred && (x.op === 'and' || x.op === 'or')));
  // Number minus date is numeric. Use the normal subtraction rules for blank operands.
  const r = x.op === 'sub' && isNum(l.t) && isDate(right.t) ? serialOf(right) : right;
  if (INT_OPS[x.op] && x.t === 'int' && intLit(l) && (x.op === 'neg' || intLit(r))) return wrapped(x.op, x.op === 'neg' ? [l] : [l, r]);
  switch (x.op) {
    case 'add': case 'sub': {
      const name = x.op;
      // Power BI rounds a folded datetime, not each row's floating-point arithmetic.
      if ((isDate(l.t) && isNum(r.t)) || (name === 'add' && isNum(l.t) && isDate(r.t))) {
        const day = litTicks(isDate(l.t) ? l : r);
        if (Number.isFinite(day)) {
          const delta = dayOffset(isDate(l.t) ? r : l);
          const value = day / TICKS + (name === 'sub' ? -delta : delta);
          if (value >= 0 && value < 2958466) return fromSerial(lit(value, 'double'));
        }
      }
      if (isDate(l.t) && isDate(r.t)) {
        const ticks = name === 'sub' ? litTicks(l) - litTicks(r) : litTicks(l) + litTicks(r);
        if (Number.isFinite(ticks) && name === 'sub') return lit(ticks / TICKS, 'double');
        // (A date and a time of day: DATE(..) + TIME(..).)
        if (ticks >= 0 && ticks < 2958466 * TICKS) return fromSerial(lit(ticks / TICKS, 'double'));
      }
      // A date and a number, either blank where it is computed (a measure): the blank is 0 (day
      // zero for the date), the result blank only when both are (patterns
      // blind20261206x47654918857-0044: a first purchase less a blank sales measure is the date).
      const dateNum = (l, r) => (isDate(l.t) ? (r.t === 'int' ? call('add_days', [l, name === 'sub' ? pop('neg', [r], 'int') : r], l.t) : fromSerial(serialOp(name, serial(l), r)))
        : l.t === 'int' ? call('add_days', [r, l], r.t) : fromSerial(serialOp('add', l, serial(r))));
      if (isDate(l.t) && isNum(r.t) || name === 'add' && isNum(l.t) && isDate(r.t)) {
        if (l.nn && r.nn) return dateNum(l, r);
        const z = v => (v.nn ? v : coalesce(v, isDate(v.t) ? (v.t === 'date' ? cast(Z0, 'date') : Z0) : lit(0, v.t)));
        const v = dateNum(z(l), z(r));
        return l.nn || r.nn ? v : caseOf([[cond('and', [cond('isnull', [l]), cond('isnull', [r])]), lit(null, v.t)]], v, v.t);
      }
      // A blank date less a date (or a date less a blank one): the blank is day zero; a blank
      // less a blank is blank.
      if (name === 'sub' && isDate(l.t) && isDate(r.t) && !(l.nn && r.nn)) {
        const z = v => (v.nn ? v : coalesce(v, v.t === 'date' ? cast(Z0, 'date') : Z0));
        const d = l.t === 'date' && r.t === 'date' ? call('date_diff_day', [z(r), z(l)], 'int') : pop('sub', [serial(z(l)), serial(z(r))], 'double');
        return caseOf([[cond('and', [cond('isnull', [l]), cond('isnull', [r])]), lit(null, d.t)]], d, d.t);
      }
      if (name === 'sub' && l.t === 'date' && r.t === 'date') return call('date_diff_day', [r, l], 'int');
      // A date minus a date: the days between them, a fraction of one with a time; a date and
      // time plus another: the second's time since day zero added to the first.
      if (name === 'sub' && isDate(l.t) && isDate(r.t)) return pop('sub', [serial(l), serial(r)], 'double');
      if (isDate(l.t) && isDate(r.t)) return caseOf([[cond('and', [cond('isnull', [l]), cond('isnull', [r])]), lit(null, 'datetime')]], fromSerial(pop('add', [coalesce(serial(l), int(0)), coalesce(serial(r), int(0))], 'double')), 'datetime');
      // A blank and a date: the blank is day zero's 0 (a date plus a blank is the date; a blank
      // less a date is minus its serial number).
      if (l.t === 'blank' && isDate(r.t)) return name === 'add' ? r : pop('neg', [serialOf(r)], 'double');
      if (isDate(l.t) && r.t === 'blank') return l;
      if (isDate(l.t) || isDate(r.t)) return keep();
      if (l.nn && r.nn) return pop(name, [N(l), N(r)], x.t, true);
      if (l.nn) return pop(name, [N(l), coalesce(r, lit(0, 'int'))], x.t, true);
      if (r.nn) return pop(name, [coalesce(l, lit(0, 'int')), N(r)], x.t, true);
      // Blank only when both are.
      return caseOf([[cond('and', [cond('isnull', [l]), cond('isnull', [r])]), lit(null, x.t)]], pop(name, [coalesce(N(l), lit(0, 'int')), coalesce(N(r), lit(0, 'int'))], x.t), x.t);
    }
    case 'mul': return pop('mul', [N(l), N(r)], x.t, x.nn);
    // x / BLANK() is x / 0; BLANK() / x is blank.
    // (Marked DAX's: to ISERROR and IFERROR, a division by zero is an error, though its value is infinity.)
    case 'div': return pop('div', [l, r.nn ? r : coalesce(r, lit(0, 'int'))], x.t, false, { dax: true });
    case 'pow': return call('power', [l, r], x.t);
    case 'neg': return pop('neg', [N(l)], x.t, x.nn);
    case 'eq': case 'ne': case 'lt': case 'le': case 'gt': case 'ge': return compare(x.op, l, r, pred);
    case 'eqs': return cond('key', [l, r]);
    case 'and': case 'or': {
      const a = bool(l, pred), b = bool(r, pred);
      return a && b ? cond(x.op, [a, b]) : keep();
    }
    case 'not': { const a = bool(l, false); return a ? cond('not', [a]) : keep(); }
    case 'bool': return bool(l, pred) ?? keep();
    case 'concat': {
      const a = asText(l), b = asText(r);
      const t = v => (v.nn ? v : coalesce(v, lit('', 'string')));
      const v = pop('concat', [t(a), t(b)], 'string', true);
      // A blank and a blank are a blank (BLANK() & BLANK()); either text, the texts.
      return a.nn || b.nn ? v : caseOf([[cond('and', [cond('isnull', [a]), cond('isnull', [b])]), lit(null, 'string')]], v, 'string');
    }
    case 'in': {
      // Compared with ==: a blank is only a blank.
      // A date and numbers: the date's serial number (DATE(2024, 1, 1) IN {45292}); a number
      // among dates, theirs.
      let v = l, vals = x.a.slice(1).map(a => L(a));
      if (isDate(v.t) && vals.some(y => isNum(y.t))) v = serialOf(v);
      if (isNum(v.t)) vals = vals.map(y => (isDate(y.t) ? serialOf(y) : y));
      const isNull = y => y.k === 'lit' && y.v === null;
      const sure = vals.filter(y => !isNull(y) && (y.k === 'lit' || y.nn)), maybe = vals.filter(y => !isNull(y) && !(y.k === 'lit' || y.nn));
      const parts = [];
      if (sure.length) { const s = cond('in', [v, ...sure]); parts.push(pred ? s : coalesce(s, lit(false, 'bool'))); }
      for (const y of maybe) parts.push(cond('key', [v, y]));
      if (vals.some(isNull)) parts.push(cond('isnull', [v]));
      return parts.length ? parts.reduce((a, b) => cond('or', [a, b])) : cond('false', []);
    }
  }
  return keep();
}

// DAX compares a blank as the other side's default (0, "", FALSE); a comparison is never blank.
// The kinds of value DAX does not compare a text with (Power BI's names for them).
const KIND = { string: 'Text', int: 'Integer', double: 'Number', decimal: 'Currency', datetime: 'Date', date: 'Date', bool: 'True/False' };
// Equality of two constants ignores case but not accents (adv-ty-compare-accented-case).
// Leave ordering to the same culture-aware sort keys as a column comparison.
const TEXT_EQUALITY = new Intl.Collator('en', { sensitivity: 'accent' });
const EXPAND = s => s.normalize('NFC').replace(/ß/g, 'ss').replace(/æ/g, 'ae').replace(/Æ/g, 'AE').replace(/œ/g, 'oe').replace(/Œ/g, 'OE');
function compare(o, l, r, pred) {
  if (!sqlText && (o === 'eq' || o === 'ne') && l.k === 'lit' && r.k === 'lit' && l.t === 'string' && r.t === 'string' && l.v != null && r.v != null) {
    const equal = TEXT_EQUALITY.compare(EXPAND(l.v), EXPAND(r.v)) === 0;
    return lit(o === 'eq' ? equal : !equal, 'bool');
  }
  // A text and a number or a date: DAX's error where the comparison is evaluated, not where it
  // is written (a branch of SWITCH that is never taken compares nothing: patterns
  // blind20261206x47653105119-0037), and not of a blank (BLANK() < 100 is true). A value of two
  // kinds is compared as it is: its kind is known only row by row.
  if ((l.t === 'string') !== (r.t === 'string') && KIND[l.t] && KIND[r.t]) {
    const msg = `DAX: comparison operations do not support comparing values of type ${KIND[l.t]} with values of type ${KIND[r.t]}. Consider using the VALUE or FORMAT function to convert one of the values.`;
    const [txt, other] = l.t === 'string' ? [l, r] : [r, l];
    if (txt.nn || txt.k === 'lit') return error(msg, 'bool');
    // A blank text is "" to a number's side: compared as the number's blank, 0.
    const asBlank = compare(o, l.t === 'string' ? lit(null, 'blank') : l, r.t === 'string' ? lit(null, 'blank') : r, pred);
    return caseOf([[cond('isnull', [txt]), asBlank]], error(msg, 'bool'), 'bool');
  }
  // A date and a number: the date's serial number (days since 1899-12-30) and the number.
  if (isDate(l.t) && isNum(r.t)) l = serialOf(l);
  else if (isNum(l.t) && isDate(r.t)) r = serialOf(r);
  // A logical and a number: DAX's error too (TRUE() = 1 does not compare).
  if ((l.t === 'bool' && isNum(r.t)) || (isNum(l.t) && r.t === 'bool')) {
    const [b, n] = l.t === 'bool' ? [l, r] : [r, l];
    throw semantic(`DAX comparison operations do not support comparing values of type True/False with values of type ${KIND[n.t]}. Consider using the VALUE or FORMAT function to convert one of the values.`);
  }
  const t = [l.t, r.t].find(y => y !== 'blank' && y !== 'variant') ?? 'int';
  if (l.nn && r.nn) return cond(o, [l, r]);
  const constant = (v, side) => (v.k === 'lit' && v.v !== null ? side : null);
  const side = constant(r, 'r') ?? constant(l, 'l');
  if (side) {
    const [k, v] = side === 'r' ? [r, l] : [l, r];
    const holds = cmpJs(o, ...(side === 'r' ? [blankJs(t), k.v] : [k.v, blankJs(t)]));
    const c = cond(o, [l, r]);
    if (holds) return cond('or', [c, cond('isnull', [v])]);
    return pred ? c : coalesce(c, lit(false, 'bool'));
  }
  const z = blankOf(t);
  const S = v => (v.nn ? v : v.k === 'lit' && v.v === null ? z : coalesce(v, z));
  return cond(o, [S(l), S(r)]);
}

const UNIT = s => String(s.v ?? '').toLowerCase();
const int = v => lit(v, 'int');
// A value as text: text itself, a whole number its digits, a logical TRUE or FALSE; a number
// with a fraction or a date to_text (as DAX writes it: 15 digits, a date en-US), which each
// dialect writes.
function asText(v) {
  // (A variant is text already: a value of mixed kinds this pass wrote as text, in a SWITCH of one.)
  if (v.t === 'string' || v.t === 'blank' || v.t === 'variant') return v;
  if (v.t === 'int') return cast(v, 'string');
  if (v.t === 'bool') return caseOf([[cond('eq', [v, lit(true, 'bool')]), lit('TRUE', 'string')], [cond('eq', [v, lit(false, 'bool')]), lit('FALSE', 'string')]], lit(null, 'string'), 'string');
  // (A number's a definition, general_number, which a dialect may write with its own: T-SQL's FORMAT.)
  return isDate(v.t) ? DEF.generalDate(v) : P.defined('general_number', [v], DEF.generalNumber(v));
}
// A value read to 15 significant digits, as Power BI does before it cuts one (0.29 * 100 is
// 28.999999999999996 in binary; ROUNDDOWN(0.29, 2) is 0.29).
// Scaled: v * 10^k rounded to a whole number, over 10^k (round(v, k) of a double rounds its binary
// value on some engines, DuckDB 2.0.1's: 0.50005, a hair below, to 0.5 at 4 places, not 0.5001).
const g15 = v => {
  v = bind(v, 'g');
  const p10 = () => call('power', [lit(10, 'double'), pop('sub', [int(14), call('floor', [call('log10', [call('abs', [v], 'double')], 'double')], 'double')], 'double')], 'double');
  return caseOf([[cond('eq', [v, int(0)]), lit(0, 'double')]],
    pop('div', [call('round', [pop('mul', [v, p10()], 'double'), int(0)], 'double'), p10()], 'double'), 'double');
};
// A value read to 15 digits, rounded to a whole number half away from zero.
const halfAway = v => {
  v = bind(v, 'ha');
  return pop('mul', [call('sign', [v], 'double'), call('floor', [pop('add', [g15(call('abs', [v], 'double')), lit(0.5, 'double')], 'double')], 'double')], 'double');
};
// A date and time as days since day zero (1899-12-30), with the fraction; and back.
const Z0 = lit('1899-12-30 00:00:00', 'datetime');
const MICRO = lit(86400000000, 'int');
// (Of a constant date or date and time: its serial number, here.)
const DAY0 = Date.UTC(1899, 11, 30);
const TICKS = 86400 * 300;
function litTicks(v) {
  if (v.k !== 'lit' || typeof v.v !== 'string' || !/^\d{4}-\d\d-\d\d( \d\d:\d\d:\d\d([.]\d+)?)?$/.test(v.v)) return NaN;
  const ms = Date.parse(`${v.v.length === 10 ? `${v.v}T00:00:00` : v.v.replace(' ', 'T')}Z`);
  return Math.round((ms - DAY0) * 0.3);
}
function serial(v) {
  const ticks = litTicks(v);
  return Number.isFinite(ticks) ? lit(ticks / TICKS, 'double') : pop('div', [call('date_diff_microsecond', [Z0, v], 'int'), MICRO], 'double');
}
// Arithmetic of serial numbers, of two constants here.
const serialOp = (name, a, b) => (a.k === 'lit' && b.k === 'lit' && typeof a.v === 'number' && typeof b.v === 'number'
  ? lit(name === 'add' ? a.v + b.v : a.v - b.v, 'double') : pop(name, [a, b], 'double'));
// A date's serial number, keeping a blank one blank.
const serialOf = v => serial(v.t === 'date' && !Number.isFinite(litTicks(v)) ? cast(v, 'datetime') : v);
// Before day zero, a serial number's whole part counts days back and its fraction the time
// forward (OLE dates: -1.5 is 1899-12-29 12:00): 2 * trunc(n) - n days from day zero.
const fromSerial = n => {
  if (n.k === 'lit' && typeof n.v === 'number' && n.v >= 0 && n.v < 2958466) {
    const day = Math.floor(n.v), ticks = Math.round((n.v - day) * TICKS);
    const at = new Date(DAY0 + day * 86400000 + Math.floor(ticks / 300) * 1000);
    const us = Math.round((ticks % 300) * 1000000 / 300);
    return lit(at.toISOString().slice(0, 19).replace('T', ' ') + (us ? `.${String(us).padStart(6, '0')}` : ''), 'datetime');
  }
  const days = n.k === 'lit' && typeof n.v === 'number' && n.v >= 0 ? n
    : caseOf([[cond('lt', [n, int(0)]), pop('sub', [pop('mul', [int(2), call('trunc', [n], 'double')], 'double'), n], 'double')]], n, 'double');
  return call('add_microseconds', [Z0, cast(call('round', [pop('mul', [days, MICRO], 'double'), int(0)], 'double'), 'int')], 'datetime');
};
// A value as a date and time, for its parts: a number is its date's (a serial number, its time to
// 1/300 of a second first: SECOND(59.6 / 86400) is 59, HOUR(0.999999) 23 and HOUR(0.99999999) the
// next day's 0: Power BI's answers); anything else, the value as a date and time.
const asDatetime = p => (isDate(p.t) ? p : isNum(p.t) ? fromSerial(pop('div', [call('round', [pop('mul', [cast(p, 'double'), lit(86400 * 300, 'double')], 'double'), int(0)], 'double'), lit(86400 * 300, 'double')], 'double')) : cast(p, 'datetime'));
const dow = v => call('extract_dow', [v], 'int');   // Sunday 0 .. Saturday 6
// IFERROR(value, alternative) and ISERROR(value): the value lowered as one expression (nothing
// bound below it), then split in two: the value with each of DAX's errors in it a blank, and
// the condition under which an error is reached (a CASE takes only the branch its conditions
// choose). A value whose errors are in a relation inside it (a subquery) cannot be split: it
// stays as it is, an error failing the query.
function tryOf(x) {
  // (Values bound as anywhere else, bind leaving out those that hold an error; a value read twice
  // not bound again here: its error, if any, IFERROR splits.)
  // (A value of two kinds not: written as text, its binds stack projections that a later pass
  // reads through, each doubling it: test/errors.test.js.)
  const outer = [lets, seen];
  let v;
  if (x.t === 'variant' || x.a[0].t === 'variant') lets = null;
  seen = null;
  inTry++;
  try { v = L(x.a[0]); } finally { [lets, seen] = outer; inTry--; }
  const sp = split(v);
  if (x.name === 'iserror') return sp ? sp.err : lit(false, 'bool');
  if (!sp || isFalse(sp.err)) return sp ? sp.v : v;
  return caseOf([[sp.err, L(x.a[1])]], sp.v, x.t);
}
const FALSE = lit(false, 'bool'), TRUE = lit(true, 'bool');
const isFalse = e => e.k === 'lit' && e.v === false;
const orElse = (a, b) => (isFalse(a) ? b : isFalse(b) ? a : cond('or', [a, b]));
const isError = e => e?.k === 'pop' && e.op === 'call' && e.name === 'error';
// (Each node's answer kept: bind asks of every value it binds, and they share their parts.)
const ERRORS = new WeakMap();
function holdsError(e, met = new Set()) {
  if (!e || typeof e !== 'object' || met.has(e)) return false;
  if (ERRORS.has(e)) return ERRORS.get(e);
  met.add(e);
  const r = isError(e) || Object.values(e).some(v => holdsError(v, met));
  ERRORS.set(e, r);
  return r;
}
function split(e) {
  if (!e || typeof e !== 'object' || e.k === 'lit' || e.k === 'ref') return { v: e, err: FALSE };
  if (isError(e)) return e.escapes ? { v: e, err: FALSE } : { v: lit(null, e.t), err: TRUE };
  if (e.k === 'case') {
    const w = [], errs = [];
    for (const [c, val] of e.w) {
      const sc = split(c), sv = split(val);
      if (!sc || !sv) return null;
      if (!isFalse(sc.err)) errs.push([sc.err, TRUE]);
      errs.push([sc.v, sv.err]);
      w.push([sc.v, sv.v]);
    }
    const se = split(e.e ?? lit(null, e.t));
    if (!se) return null;
    const none = errs.every(([, v]) => isFalse(v)) && isFalse(se.err);
    return { v: { ...e, w, e: se.v }, err: none ? FALSE : { k: 'case', w: errs, e: se.err, t: 'bool', nn: true } };
  }
  if (e.k === 'pop') {
    const parts = e.a.map(split);
    if (parts.some(q => !q)) return null;
    let err = FALSE;
    // COALESCE takes an argument only when those before it are blank.
    if (e.op === 'coalesce') {
      for (let i = parts.length - 1; i >= 0; i--) err = i === parts.length - 1 ? parts[i].err : orElse(parts[i].err, isFalse(err) ? FALSE : cond('and', [cond('isnull', [parts[i].v]), err]));
    } else for (const q of parts) err = orElse(err, q.err);
    // DAX's / by zero (ISERROR(1 / 0) is TRUE).
    if (e.op === 'div' && e.dax) err = orElse(err, cond('eq', [parts[1].v, int(0)]));
    return { v: { ...e, a: parts.map(q => q.v) }, err };
  }
  return holdsError(e) ? null : { v: e, err: FALSE };
}
// The values a function of DAX's has no result for: its error (SQL gives NaN or infinity).
const outside = (v, lo, hi) => cond('or', [cond('lt', [v, lit(lo, 'double')]), cond('gt', [v, lit(hi, 'double')])]);
const DOMAIN = {
  dax_asin: v => outside(v, -1, 1), dax_acos: v => outside(v, -1, 1),
  dax_cot: v => cond('eq', [v, int(0)]), dax_coth: v => cond('eq', [v, int(0)]),
  dax_atanh: v => cond('ge', [call('abs', [v], 'double'), int(1)]), dax_acoth: v => cond('le', [call('abs', [v], 'double'), int(1)]),
  dax_acosh: v => cond('lt', [v, int(1)]),
};
const FALLIBLE = new Map([
  ...Object.keys(financialArgs), 'COMBIN', 'COMBINA', 'PERMUT',
  'NORM.DIST', 'NORM.INV', 'NORM.S.DIST', 'NORM.S.INV', 'EXPON.DIST', 'POISSON.DIST', 'T.DIST', 'T.DIST.2T',
  'T.DIST.RT', 'T.INV', 'T.INV.2T', 'CHISQ.DIST', 'CHISQ.DIST.RT', 'CHISQ.INV', 'CHISQ.INV.RT',
  'BETA.DIST', 'BETA.INV', 'CONFIDENCE.NORM', 'CONFIDENCE.T',
].map(n => [`dax_${n.toLowerCase().replaceAll('.', '_')}`, n]));
const domainError = (name, bad, v, t) => caseOf([[bad, error(`DAX: An argument of function '${name}' has the wrong data type or the result is too large or too small`, t)]], v, t);

// VALUE of a text (and a text in arithmetic), as Power BI reads one (en-US): spaces around it,
// thousands separators and a dollar sign left out, (5) as -5, an exponent; a date (2024-01-01,
// 6/30/2024) its serial number, a time (12:00, 3:00 PM) its fraction of a day; anything else
// ("", "abc", "10%") DAX's error.
const NUMBER_TEXT = '^[-+]?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][-+]?[0-9]+)?$';
function textValue(p) {
  const S = v => lit(v, 'string');
  // A constant that reads as a number: its value, here (the SQL below for it is long).
  if (p.k === 'lit' && typeof p.v === 'string') {
    const s = p.v.replace(/^ +| +$/g, '').replaceAll(',', '').replaceAll('$', '');
    const neg = /^\(.*\)$/.test(s), inner = neg ? s.slice(1, -1) : s;
    if (new RegExp(NUMBER_TEXT).test(inner)) return lit(neg ? -Number(inner) : Number(inner), 'double');
    // Else the branch below it takes, chosen here: a date's, a time's, or DAX's error.
    const tt = p.v.replace(/^ +| +$/g, '');
    if (/^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$/.test(tt) || /^[0-9]{1,2}\/[0-9]{1,2}\/[0-9]{4}$/.test(tt)) { const d = lit(tt, 'string'); return serialOf(P.defined('parse_datetime', [d], DEF.parseDatetime(d))); }
    if (!/^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})? ?([AaPp][Mm])?$/.test(tt)) return error('DAX: Cannot convert value of type Text to type Number', 'double');
  }
  const raw = bind(p, 'vraw');
  const parsed = bind(P.defined('parse_number', [raw], (() => {
    const t = bind(call('trim', [raw], 'string'), 'vt');
    const is = (x, re) => cond('and', [cond('ne', [x, S('')]), cond('eq', [call('regexp_replace', [x, S(re), S('')], 'string'), S('')])]);
    const grab = (re, k = '\\1') => call('regexp_replace', [t, S(re), S(k)], 'string');
    const s1 = bind(call('replace', [call('replace', [t, S(','), S('')], 'string'), S('$'), S('')], 'string'), 'vs');
    const neg = bind(is(s1, '^\\(.*\\)$'), 'vneg');
    const inner = bind(caseOf([[neg, call('substring', [s1, int(2), pop('sub', [call('length', [s1], 'int'), int(2)], 'int')], 'string')]], s1, 'string'), 'vin');
    const isNumber = bind(is(inner, NUMBER_TEXT), 'visn');
    const n = bind(cast(caseOf([[isNumber, inner]], lit(null, 'string'), 'string'), 'double'), 'vn');
    const h = cast(grab('^([0-9]+):[\\s\\S]*$'), 'int'), m = cast(grab('^[0-9]+:([0-9]+)[\\s\\S]*$'), 'int');
    const sec = caseOf([[is(t, '^[0-9]+:[0-9]+:[0-9]+[\\s\\S]*$'), cast(grab('^[0-9]+:[0-9]+:([0-9]+)[\\s\\S]*$'), 'int')]], int(0), 'int');
    const pm = is(t, '^[\\s\\S]*[Pp][Mm]$'), am = is(t, '^[\\s\\S]*[Aa][Mm]$');
    const hour = caseOf([[cond('and', [pm, cond('lt', [h, int(12)])]), pop('add', [h, int(12)], 'int')], [cond('and', [am, cond('eq', [h, int(12)])]), int(0)]], h, 'int');
    const time = pop('div', [pop('add', [pop('add', [pop('mul', [hour, int(3600)], 'int'), pop('mul', [m, int(60)], 'int')], 'int'), sec], 'int'), lit(86400, 'double')], 'double');
    return caseOf([
      [cond('isnull', [raw]), lit(null, 'double')],
      [isNumber, caseOf([[neg, pop('neg', [n], 'double')]], n, 'double')],
      [cond('or', [is(t, '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$'), is(t, '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$')]), serialOf(P.defined('parse_datetime', [t], DEF.parseDatetime(t)))],
      [is(t, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})? ?([AaPp][Mm])?$'), time],
    ], lit(null, 'double'), 'double');
  })()), 'vp');
  return caseOf([[cond('and', [cond('notnull', [raw]), cond('isnull', [parsed])]), error('DAX: Cannot convert value of type Text to type Number', 'double')]], parsed, 'double');
}

// Shift the point on the digits themselves, not a double. Text rounds a half to
// even, unlike conversion of a number (CONVERT("12.5", INTEGER) is 12, not 13).
function textInteger(p) {
  const S = v => lit(v, 'string');
  const bad = error('DAX: the result of a conversion is too large or too small', 'int');
  let direct, numeric, result;
  if (p.k === 'lit') {
    const s = p.v?.replace(/^ +| +$/g, '').replaceAll(',', '').replaceAll('$', '').replace(/^\((.*)\)$/, '-$1');
    if (new RegExp(NUMBER_TEXT).test(s)) {
      const m = /^([-+]?)(\d*)(?:[.](\d*))?(?:[eE]([-+]?\d+))?$/.exec(s);
      const [, sign, a, b = '', exp = '0'] = m;
      const d = (a + b).replace(/^0+/, '');
      const point = d.length - b.length + Number(exp);
      if (!d || point < 0) return int(0);
      if (point > 19) return bad;
      let n = BigInt(d.slice(0, point).padEnd(point, '0'));
      const fraction = d.slice(point).replace(/0+$/, '');
      if (fraction > '5' || (fraction === '5' && n % 2n)) n++;
      if (sign === '-') n = -n;
      return BigInt.asIntN(64, n) === n ? int(n) : bad;
    }
  } else {
    const strip = (v, re) => call('regexp_replace', [v, S(re), S('')], 'string');
    const matches = (v, re) => cond('and', [cond('ne', [v, S('')]), cond('eq', [strip(v, re), S('')])]);
    const len = v => call('length', [v], 'int');
    // Plain integer text needs no decimal shift. Keep it out of both parsers.
    const plain = matches(p, '^[-+]?[0-9]+$');
    direct = bind(call('try_cast', [caseOf([[plain, p]], S(null), 'string')], 'int'), 'direct');
    p = bind(caseOf([[cond('isnull', [direct]), p]], S(null), 'string'), 'other');
    const clean = bind(strip(call('trim', [p], 'string'), '[,$]'), 'clean');
    const negative = tcat(S('-'), strip(clean, '^[(]|[)]$'));
    const s = bind(caseOf([[matches(clean, '^[(].*[)]$'), negative]], clean, 'string'), 'digits');
    numeric = bind(matches(s, NUMBER_TEXT), 'numeric');
    const sign = cond('eq', [call('left', [s, int(1)], 'string'), S('-')]);
    const mantissa = bind(strip(s, '^[-+]|[eE].*$'), 'mantissa');
    const d = bind(strip(strip(mantissa, '[.]'), '^0+'), 'coefficient');
    const exp = bind(strip(s, '^[-+0-9.]*[eE]?'), 'exponent');
    // Only the position, never the coefficient, can go through floating point.
    // Even an exponent outside int64 just puts the point beyond either end.
    const shift = coalesce(call('try_cast', [exp], 'double'), int(0));
    const frac = strip(mantissa, '^[0-9]*[.]?');
    const point = bind(pop('add', [pop('sub', [len(d), len(frac)], 'int'), shift], 'double'), 'point');
    // Bound the substring even where the engine evaluates a branch it does not take.
    const within = cond('and', [cond('ge', [point, int(0)]), cond('le', [point, int(19)])]);
    const n = bind(cast(caseOf([[within, point]], int(0), 'double'), 'int'), 'places');
    const whole = call('left', [tcat(d, S('0000000000000000000')), n], 'string');
    const signed = tcat(caseOf([[sign, S('-0')]], S('0'), 'string'), whole);
    const base = bind(call('try_cast', [signed], 'int'), 'integer');
    const tail = bind(strip(call('substring_from', [d, pop('add', [n, int(1)], 'int')], 'string'), '0+$'), 'fraction');
    const odd = cond('ne', [call('mod', [base, int(2)], 'int'), int(0)]);
    const up = cond('or', [cond('gt', [tail, S('5')]), cond('and', [cond('eq', [tail, S('5')]), odd])]);
    const step = caseOf([[sign, int(-1)]], int(1), 'int');
    // A carry past either endpoint is a DAX error, not an engine overflow:
    // IFERROR must be able to take it, even on engines evaluating both arms.
    const limit = caseOf([[sign, int(-9223372036854775808n)]], int(9223372036854775807n), 'int');
    const next = pop('add', [pop('nullif', [base, limit], 'int'), step], 'int');
    result = caseOf([
      [cond('or', [cond('eq', [d, S('')]), cond('lt', [point, int(0)])]), int(0)],
      [cond('or', [cond('gt', [point, int(19)]), cond('isnull', [base])]), bad],
      [up, caseOf([[cond('eq', [base, limit]), bad]], next, 'int')],
    ], base, 'int');
  }
  const v = bind(textValue(numeric ? caseOf([[numeric, S(null)]], p, 'string') : p), 'number');
  const fl = bind(call('floor', [v], 'double'), 'floor');
  const half = cond('eq', [pop('sub', [v, fl], 'double'), lit(0.5, 'double')]);
  const odd = cond('ne', [call('mod', [cast(fl, 'int'), int(2)], 'int'), int(0)]);
  const even = caseOf([[odd, pop('add', [fl, int(1)], 'double')]], fl, 'double');
  const rounded = cast(caseOf([[half, even]], v, 'double'), 'int');
  return numeric ? caseOf([[cond('notnull', [direct]), direct], [numeric, result]], rounded, 'int') : rounded;
}

// Text as a date and time: an ISO constant (YYYY-MM-DD) a cast, or DAX's error where it is no
// date (2023-02-29); else parse_datetime (DAX's en-US forms too: 3/5/2024, March 5, 2024),
// named, as an engine with its own parser of dates writes it. A text it reads as no date is
// DAX's error (a blank where the parser has none: IFERROR(DATEVALUE("2023-02-29"), ...) takes the
// alternative).
const NOT_DATE = 'DAX: Cannot convert value of type Text to type Date';
function textDate(p) {
  const m = p.k === 'lit' ? /^(\d{4})-(\d\d)-(\d\d)(?:[ T](\d\d):(\d\d)(?::(\d\d))?)?$/.exec(p.v) : null;
  if (m) {
    const [y, mo, d, h = 0, mi = 0, sec = 0] = m.slice(1).map(v => (v === undefined ? undefined : Number(v)));
    const at = new Date(Date.UTC(y, mo - 1, d));
    const valid = at.getUTCFullYear() === y && at.getUTCMonth() === mo - 1 && at.getUTCDate() === d && h < 24 && mi < 60 && sec < 60;
    return valid ? cast(p, 'datetime') : error(NOT_DATE, 'datetime');
  }
  const t = bind(p, 'dtx');
  const v = bind(P.defined('parse_datetime', [t], DEF.parseDatetime(t)), 'dtv');
  return caseOf([[cond('and', [cond('notnull', [t]), cond('isnull', [v])]), error(NOT_DATE, 'datetime')]], v, 'datetime');
}

// A SEARCH pattern as a regular expression: ? any one character, * any run of them, ~ the
// character after it as itself; the rest as themselves.
const wildcard = p => {
  let out = '';
  for (let i = 0; i < p.length; i++) {
    const ch = p[i];
    if (ch === '~' && i + 1 < p.length) { out += esc(p[++i]); continue; }
    out += ch === '?' ? '[\\s\\S]' : ch === '*' ? '[\\s\\S]*?' : esc(ch);
  }
  return out;
};
const esc = ch => (/[\\^$.|?*+()[\]{}]/.test(ch) ? '\\' + ch : ch);
const tcat = (...xs) => xs.reduce((l, r) => pop('concat', [l, r], 'string', true));

// WEEKNUM(date, type): weeks of the year from the week holding January 1, starting on Sunday
// (1, 17), Monday (2, 11), Tuesday (12) .. Saturday (16); 21: ISO 8601's week (Monday first, the
// week of its Thursday, numbered in that Thursday's year).
const dayOfYear = v => pop('add', [call('date_diff_day', [call('date_trunc_year', [v], 'date'), v], 'int'), int(1)], 'int');
function weeknum(d, type) {
  const jan1 = call('date_trunc_year', [d], 'date');
  const by = start => pop('add', [cast(call('floor', [pop('div', [pop('add', [pop('sub', [dayOfYear(d), int(1)], 'int'),
    call('mod', [pop('add', [pop('sub', [dow(jan1), start], 'int'), int(7)], 'int'), int(7)], 'int')], 'int'), int(7)], 'double')], 'double'), 'int'), int(1)], 'int');
  const iso = () => {
    const thursday = call('add_days', [d, pop('sub', [int(3), call('mod', [pop('add', [dow(d), int(6)], 'int'), int(7)], 'int')], 'int')], 'date');
    return pop('add', [cast(call('floor', [pop('div', [pop('sub', [dayOfYear(thursday), int(1)], 'int'), int(7)], 'double')], 'double'), 'int'), int(1)], 'int');
  };
  const START = { 1: 0, 2: 1, 11: 1, 12: 2, 13: 3, 14: 4, 15: 5, 16: 6, 17: 0 };
  if (type.k === 'lit') {
    if (Number(type.v) === 21) return iso();
    if (START[Number(type.v)] == null) throw unsupported(`WEEKNUM's return type ${type.v}`);
    return by(int(START[Number(type.v)]));
  }
  const t = cast(type, 'int');
  const start = caseOf([[cond('eq', [t, int(1)]), int(0)], [cond('eq', [t, int(2)]), int(1)], [cond('eq', [t, int(17)]), int(0)]], pop('sub', [t, int(11)], 'int'), 'int');
  return caseOf([[cond('eq', [t, int(21)]), iso()]], by(start), 'int');
}

function fn(x) {
  if (x.name === 'iferror' || x.name === 'iserror') return tryOf(x);
  if (x.name === 'fixedif') {
    const [test, fixed, raw] = x.a;
    const exact = fixed.name === 'currency' ? fixed.a[0] : fixed;
    // When only the rounding differs, both arms read the same value. Tick
    // division shares the numerator but must guard its own zero/overflow errors.
    if (exact !== raw) {
      const split = (a, b) => L0(caseOf([[test, a]], b, 'double'), false);
      if (!lets || !raw.a?.length || exact.a?.[0] !== raw.a[0]) return split(fixed, raw);
      const n = bind(L(raw.a[0]), 'dn');
      const withN = v => ({ ...v, a: [n, ...v.a.slice(1)] });
      return split(fixed === exact ? withN(exact) : { ...fixed, a: [withN(exact)] }, withN(raw));
    }
  }
  // A date difference used as a number is a signed duration, not a date before day zero.
  if (x.name === 'date_serial' && x.a[0].k === 'fn' && x.a[0].name === 'serial_date' && x.a[0].a[0].op === 'sub')
    return L(x.a[0].a[0]);
  const a = x.a.map(v => L(v));
  if (x.name.startsWith('dax_') && x.name !== 'dax_format_number' && x.name !== 'dax_format_date') {
    const v = call(x.name, a, x.t, x.nn), bad = DOMAIN[x.name]?.(a[0]);
    if (bad) return domainError(x.name.slice(4).toUpperCase(), bad, v, x.t);
    // A financial or statistical function's arguments it has no answer for (each dialect's
    // definition gives NaN for them): DAX's error, which IFERROR catches.
    if (x.t === 'double' && FALLIBLE.has(x.name)) {
      const b = bind(v, 'fx');
      return domainError(FALLIBLE.get(x.name), call('isnan', [b], 'bool'), b, x.t);
    }
    return v;
  }
  const keep = () => ({ ...x, a });
  const T = i => asText(a[i]);
  const [p, q, s] = a;
  switch (x.name) {
    case 'isblank': return cond('isnull', [p]);
    // A value of mixed kinds' number, or its text (blank when it holds the other kind): each
    // dialect reads its kind (functions/aggregate.js numbersOnly).
    case 'variant_number': return call('variant_number', [p], 'double');
    case 'variant_text': return call('variant_text', [p], 'string');
    // DAX's ERROR: the query fails with its message.
    // (escapes: an error IFERROR and ISERROR do not catch, as Power BI's does not: tryOf.)
    case 'error': { const e = call('error', [T(0)], x.t === 'variant' ? 'string' : x.t); if (x.escapes) e.escapes = true; return e; }
    // The date and time the query runs at (Substrait's execution context: its current date, its
    // current timestamp in the session's zone or in UTC), each named, as each engine has its own.
    case 'today': case 'now': case 'utctoday': case 'utcnow': return call(x.name, [], 'datetime', true);
    // REPT of the count rounded (REPT("ab", 2.7) is "ababab"), FACT of the number's whole part
    // (FACT(5.9) is 120): Power BI's (contoso/functions/functions-fact-rept).
    case 'rept': return domainError('REPT', cond('lt', [q, int(0)]), call('rept', [T(0), cast(halfAway(q), 'int')], 'string'), 'string');
    // A number (FACT(170) is past a 64-bit whole number); of a negative number, or of one past
    // 170 (past a double), DAX's error (Power BI: FACT(171) raises).
    case 'fact': {
      const n = bind(cast(call('trunc', [p], 'double'), 'int'), 'fn');
      return domainError('FACT', cond('or', [cond('lt', [n, int(0)]), cond('gt', [n, int(170)])]), call('fact', [n], 'double'), 'double');
    }
    // EVEN and ODD: away from zero, to the next even or odd whole number (ODD(0) is 1).
    case 'even': return cast(pop('mul', [pop('mul', [call('sign', [p], 'double'), call('ceil', [pop('div', [call('abs', [p], 'double'), int(2)], 'double')], 'double')], 'double'), int(2)], 'double'), 'int');
    case 'odd': {
      const up = v => pop('sub', [pop('mul', [call('ceil', [pop('div', [pop('add', [v, int(1)], 'double'), int(2)], 'double')], 'double'), int(2)], 'double'), int(1)], 'double');
      return cast(caseOf([[cond('lt', [p, int(0)]), pop('neg', [up(call('abs', [p], 'double'))], 'double')]], up(p), 'double'), 'int');
    }
    // REPLACE: num characters from start replaced by the new text.
    // A blank new text is "" (REPLACE("abc", 2, 1, BLANK()) is "ac").
    case 'replace': return tcat(call('left', [T(0), pop('sub', [q, int(1)], 'int')], 'string'), coalesce(T(3), lit('', 'string')), call('substring_from', [T(0), pop('add', [q, s], 'int')], 'string'));
    case 'weeknum': return weeknum(p, q);
    // A fixed decimal: four places; past its range (922337203685477.5808, as 922337203685477 and
    // 0.5808: each a double exactly) DAX's error. The value bound once (named twice, an engine
    // would compute it in a row of its own, outside the branch a DIVIDE takes it in).
    // A double, as Power BI converts one: a whole number of ten-thousandths, v * 10000 rounded half
    // away from zero (0.50005, a double a hair below it, is 5000.5 ten-thousandths: 0.5001, where
    // round(v, 4) gives 0.5 on DuckDB 2.0.1).
    case 'currency': {
      // A whole multiplier preserves the four places. Check the exact product
      // on engines that don't already wrap it to a signed count of ticks.
      if (p.k === 'pop' && p.op === 'mul' && p.a.some(v => v.t === 'decimal') && p.a.some(v => v.t === 'int')) {
        const v = bind({ ...p, t: 'decimal' }, 'cy');
        const limit = s => cast(lit(s, 'string'), 'decimal');
        const outside = cond('or', [cond('lt', [v, limit('-922337203685477.5808')]), cond('gt', [v, limit('922337203685477.5807')])]);
        return P.defined('checked_currency', [v], caseOf([[outside, error(FIXED, 'decimal')]], v, 'decimal'));
      }
      const v = bind(p, 'cy');
      const four = v.t === 'double'
        ? pop('div', [call('round', [pop('mul', [v, lit(10000, 'int')], 'double'), lit(0, 'int')], 'double'), lit(10000, 'int')], 'decimal')
        : call('round', [v, lit(4, 'int')], 'decimal');
      return checkCurrency(v, four);
    }
    case 'fixedif': return caseOf([[bool(p, true), q]], s, 'double');
    // Values of different kinds together (a number or a text): as text, as DAX writes them.
    case 'coalesce': return x.t === 'variant' ? coalesce(...a.map(asText)) : coalesce(...a);
    // Two fixed decimals: their ten-thousandths divided, as whole numbers (exact as doubles), so
    // the quotient is rounded once, as Power BI's is (TPC-DS SF1 fuzz3-0126: 25.56359375, its
    // doubles' quotient a tick off on a 9-digit boundary).
    // Power BI: DIVIDE(BLANK(), b) is BLANK without reading b; guard with CASE WHEN p IS NULL
    // whenever b may raise a runtime error so SQL `/` cannot evaluate b eagerly on mixed chunks.
    case 'divide': {
      const bp = (!p.nn && mayRaise(q)) || a.length > 2 ? bind(p, 'dn') : p;
      const bq = !mayRaise(q) ? bind(q, 'dd')
        : !bp.nn ? bind(caseOf([[cond('notnull', [bp]), q]], lit(null, q.t), q.t), 'dd')
        : bind(q, 'dd');
      const guardBlank = body => (!bp.nn && mayRaise(bq) ? caseOf([[cond('isnull', [bp]), lit(null, x.t)]], body, x.t) : body);
      if (x.a[0]?.t === 'decimal' && x.a[1]?.t === 'decimal') {
        const ticks = v => cast(cast(call('round', [pop('mul', [v, lit(10000, 'int')], 'double'), lit(0, 'int')], 'double'), 'int'), 'double');
        const [tp, tq] = [ticks(bp), ticks(bq)];
        return a.length === 2 ? guardBlank(pop('div', [tp, pop('nullif', [tq, lit(0, 'int')], 'double')], x.t))
          : caseOf([[cond('isnull', [bp]), lit(null, x.t)], [cond('eq', [coalesce(bq, lit(0, 'int')), lit(0, 'int')]), s]], pop('div', [tp, tq], x.t), x.t);
      }
      return a.length === 2 ? guardBlank(pop('div', [bp, pop('nullif', [bq, lit(0, 'int')], bq.t)], x.t))
      // (A blank numerator: a blank, whatever the alternative: DIVIDE(BLANK(), 0, 5) is blank.)
        : caseOf([[cond('isnull', [bp]), lit(null, x.t)], [cond('eq', [coalesce(bq, lit(0, 'int')), lit(0, 'int')]), s]], pop('div', [bp, bq], x.t), x.t);
    }
    // Divide the count of ten-thousandths as a double. Power BI adds a signed half
    // before truncating: even an odd whole count just above 2^52 rounds up.
    case 'cydiv': case 'cydivide': {
      const amount = bind(p, 'cya');
      const divisor = !amount.nn && mayRaise(q) ? caseOf([[cond('notnull', [amount]), q]], lit(null, q.t), q.t) : q;
      const nonzero = q.k === 'lit' && !!q.v;
      const d = nonzero ? q : bind(coalesce(divisor, int(0)), 'cyd');
      // The scaled decimal needs 19 integer digits. Convert only the whole count to a double.
      const ticks = amount.t === 'decimal'
        ? cast(cast(pop('mul', [amount, int(10000)], 'wideDecimal'), 'int'), 'double')
        : cast(call('round', [pop('mul', [amount, int(10000)], 'double'), int(0)], 'double'), 'double');
      const v = bind(pop('div', [ticks, nonzero ? d : pop('nullif', [d, int(0)], d.t)], 'double'), 'cyq');
      const half = pop('mul', [call('sign', [v], 'double'), lit(0.5, 'double')], 'double');
      let n = cast(call('trunc', [pop('add', [v, half], 'double')], 'double'), 'int');
      // A divisor greater than one in magnitude brings even the largest count back into range.
      if (!(nonzero && Math.abs(Number(q.v)) > 1)) {
        n = caseOf([[cond('ge', [v, lit(2 ** 63, 'double')]), error(FIXED, 'int')],
          [cond('lt', [v, lit(-(2 ** 63), 'double')]), error(FIXED, 'int')]], n, 'int');
      }
      const fixed = P.defined('currency_from_ticks', [n], pop('mul', [n, lit(0.0001, 'decimal')], 'decimal'));
      if (nonzero || (x.name === 'cydivide' && !s)) return fixed;
      // Power BI checks a double alternative, but a whole number wraps as it converts to currency.
      let zero = s ? cast(s, 'decimal') : error('A division by zero has been encountered.', 'decimal');
      if (s?.t === 'double') zero = checkCurrency(s, zero);
      return caseOf([[cond('isnull', [amount]), lit(null, 'decimal')], [cond('eq', [d, int(0)]), zero]], fixed, 'decimal');
    }
    // The number rounded to a whole one, a blank as 0 (Power BI: ISEVEN(2.9) is false,
    // ISEVEN(BLANK()) true).
    case 'iseven': case 'isodd': {
      const v = coalesce(p, lit(0, 'int'));
      const n = p.t === 'int' ? v : cast(halfAway(cast(v, 'double')), 'int');
      return cond(x.name === 'iseven' ? 'eq' : 'ne', [call('mod', [n, lit(2, 'int')], 'int'), lit(0, 'int')]);
    }
    case 'abs': case 'sign': case 'sqrt': case 'exp': case 'ln': case 'log10': case 'power': return call(x.name, a, x.t);
    // To base 10, log10's (exact at powers of ten: LOG(1000) is 3).
    case 'log': return q.k === 'lit' && q.v === 10 ? call('log10', [p], 'double') : pop('div', [call('ln', [p], 'double'), call('ln', [q], 'double')], 'double');
    // DAX's MOD: the sign of the divisor.
    case 'mod': {
      // Whole operands stay whole: a double quotient loses the low bit of a key past 2^53.
      if (p.t === 'int' && q.t === 'int' && x.t === 'int') {
        const m = bind(call('mod', [p, q], 'int'), 'mdm'), z = lit(0, 'int');
        const off = cond('or', [cond('and', [cond('lt', [m, z]), cond('gt', [q, z])]), cond('and', [cond('gt', [m, z]), cond('lt', [q, z])])]);
        return caseOf([[off, pop('add', [m, q], 'int')]], m, 'int');
      }
      return pop('sub', [p, pop('mul', [q, call('floor', [pop('div', [p, q], 'double')], 'double')], x.t)], x.t);
    }
    // QUOTIENT divides as doubles. Power BI adds half to the truncated magnitude
    // before converting it: even an odd integer above 2^52 rounds up that way.
    case 'quotient': {
      const den = pop('nullif', [cast(q, 'double'), int(0)], 'double');
      const v = bind(call('trunc', [pop('div', [cast(p, 'double'), den], 'double')], 'double'), 'quotient');
      const magnitude = call('abs', [v], 'double');
      const rounded = call('floor', [pop('add', [magnitude, lit(0.5, 'double')], 'double')], 'double');
      const signed = pop('mul', [call('sign', [v], 'double'), rounded], 'double');
      return domainError('QUOTIENT', cond('ge', [magnitude, lit(2 ** 63, 'double')]), call('try_cast', [signed], 'int'), 'int');
    }
    case 'int': return cast(call('floor', [p], 'double'), 'int');
    // Half away from zero, of the value read to 15 digits (ROUND(1.005, 2) is 1.01: 1.005 is
    // 1.00499… in binary, which an engine's round takes down).
    case 'round': {
      const k = call('power', [int(10), q], 'double');
      const r = pop('div', [halfAway(pop('mul', [p, k], 'double')), k], 'double');
      return x.t === 'double' ? r : cast(r, x.t);
    }
    case 'value': return x.t === 'int' ? textInteger(p) : p.t === 'string' ? textValue(p) : cast(p, 'double');
    case 'greatest': case 'least': return call(x.name, x.t === 'variant' ? a.map(asText) : a, x.t);
    case 'upper': case 'lower': return call(x.name, [T(0)], 'string');
    case 'len': return call('length', [T(0)], 'int');
    // A negative count, and MID's start before the first character, are DAX's error ("An argument
    // of function 'LEFT' has the wrong data type or has an invalid value").
    case 'left': case 'right': {
      const n = q ?? int(1), v = call(x.name, [T(0), n], 'string');
      if ((n.k === 'lit' && n.v >= 0) || (n.k === 'pop' && n.op === 'call' && n.name === 'length')) return v;
      return caseOf([[cond('lt', [n, int(0)]), error(`DAX: ${x.name.toUpperCase()}: the number of characters is negative`, 'string')]], v, 'string');
    }
    case 'mid': {
      const v = call('substring', [T(0), q, s], 'string');
      const bad = [...(q.k === 'lit' && q.v >= 1 ? [] : [cond('lt', [q, int(1)])]), ...(s.k === 'lit' && s.v >= 0 ? [] : [cond('lt', [s, int(0)])])];
      return bad.length ? caseOf(bad.map(b => [b, error('DAX: MID: the start is before the first character, or the length negative', 'string')]), v, 'string') : v;
    }
    // DAX's TRIM: the spaces at the ends gone, and each run of them inside one space.
    case 'trim': return call('regexp_replace', [call('trim', [T(0)], 'string'), lit(' {2,}', 'string'), lit(' ', 'string')], 'string');
    // Standard Substrait SQL string primitives (SQL.TRIM / LTRIM / RTRIM / LIKE / REGEXP_*).
    case 'sql_trim': return call('trim', [T(0), a[1] ? T(1) : lit(' \t\r\n', 'string')], 'string');
    case 'ltrim': case 'rtrim': return call(x.name, [T(0), a[1] ? T(1) : lit(' \t\r\n', 'string')], 'string');
    case 'like': case 'regexp_like': return call(x.name, [T(0), T(1)], 'bool');
    case 'regexp_extract': return call('regexp_extract', [T(0), T(1)], 'string');
    case 'regexp_replace': return call('regexp_replace', [T(0), T(1), T(2)], 'string');
    case 'regexp_count': return call('regexp_count', [T(0), T(1)], 'int');
    // EXACT: named, as T-SQL's (its = takes no trailing spaces, by its collation) is its own.
    case 'exact': return P.defined('exact', [T(0), T(1)], cond('eq', [coalesce(T(0), lit('', 'string')), coalesce(T(1), lit('', 'string'))]));
    case 'containsstringexact': return call('contains', [coalesce(T(0), lit('', 'string')), coalesce(T(1), lit('', 'string'))], 'bool', true);
    // CONTAINSSTRING: without regard to case, SEARCH's wildcards (? one character, * any, ~ the
    // next literally) in a constant; a blank text holds nothing, "" neither (Power BI:
    // CONTAINSSTRING(BLANK(), "") is FALSE, CONTAINSSTRING("abc", "") TRUE).
    case 'containsstring': {
      const within = call('lower', [T(0)], 'string');
      const wild = a[1].k === 'lit' && typeof a[1].v === 'string' && /[?*~]/.test(a[1].v) ? wildcard(a[1].v.toLowerCase()) : null;
      const found = wild != null
        ? call('contains', [call('regexp_replace', [within, lit(wild, 'string'), lit('\u0001', 'string')], 'string'), lit('\u0001', 'string')], 'bool', true)
        : call('contains', [within, call('lower', [coalesce(T(1), lit('', 'string'))], 'string')], 'bool', true);
      return caseOf([[cond('isnull', [T(0)]), lit(false, 'bool')]], found, 'bool');
    }
    // UNICODE: named, as an engine's own function of a character's code (any character) is.
    // (A constant text cut in UTF-16 units, as Power BI cuts it, starting with half of a character
    // outside the basic plane: DAX's error, UNICODE(LEFT("😀a", 1)), adv-ty-unicode-surrogates.)
    case 'unicode': {
      const s = utf16Of(a[0]), u = s?.charCodeAt(0);
      if (u >= 0xD800 && u <= 0xDFFF && !(u <= 0xDBFF && s.charCodeAt(1) >= 0xDC00 && s.charCodeAt(1) <= 0xDFFF)) return error("DAX: UNICODE: half of a character", x.t);
      return P.defined('unicode', [T(0)], DEF.codePoint(T(0)));
    }
    // FIND(text, within, start, notfound), and SEARCH without regard to case.
    case 'find': case 'search': {
      // (SEARCH's ø is an o: Power BI's SEARCH("O", "København") is 2, its Ō no O: adv-ty-search-unicode-columns.)
      const low = v => (x.name === 'search' ? call('replace', [call('lower', [v], 'string'), lit('ø', 'string'), lit('o', 'string')], 'string') : v);
      const within = call('substring_from', [coalesce(T(1), lit('', 'string')), s], 'string');
      // SEARCH's wildcards (? one character, * any, ~ the next literally) in a constant: the
      // first match marked by a character no text holds, its place that character's.
      // An empty text to find is found at 1, whatever the start (Power BI: SEARCH("", "abc", 2) is 1).
      if (a[0].k === 'lit' && a[0].v === '' ) return int(1);
      const wild = x.name === 'search' && a[0].k === 'lit' && typeof a[0].v === 'string' && /[?*~]/.test(a[0].v) ? wildcard(a[0].v.toLowerCase()) : null;
      const pos = wild != null
        ? call('strpos', [call('regexp_replace', [low(within), lit(`^([\\s\\S]*?)${wild}[\\s\\S]*$`, 'string'), lit('\\1\u0001', 'string')], 'string'), lit('\u0001', 'string')], 'int')
        : call('strpos', [low(within), low(coalesce(T(0), lit('', 'string')))], 'int');
      return caseOf([[cond('eq', [pos, int(0)]), a[3]]], pop('add', [pos, pop('sub', [s, int(1)], 'int')], 'int'), 'int');
    }
    // (An instance number below 1: DAX's error.) A blank new text is "" (Power BI:
    // SUBSTITUTE("abc", "b", BLANK()) is "ac").
    case 'substitute': {
      // A far occurrence the body writes as one regular expression: as it is; else a function a
      // dialect can write natively (T-SQL: each position named once).
      const nth = (...v) => { const e = DEF.replaceNth(...v); return e.k === 'pop' && e.op === 'call' && e.name === 'regexp_replace' ? e : P.defined('replace_nth', v, e); };
      const neu = T(2).k === 'lit' && T(2).v != null ? T(2) : coalesce(T(2), lit('', 'string'));
      return a.length === 3 ? call('replace', [T(0), T(1), neu], 'string')
        : caseOf([[cond('lt', [a[3], int(1)]), error('DAX: SUBSTITUTE: the instance number must be 1 or more', 'string')]], nth(T(0), T(1), neu, a[3]), 'string');
    }
    // A path's items ("|" between them): "" holds one (Power BI: PATHLENGTH("") is 1), a blank
    // path's length is blank, a position past either end is blank.
    case 'pathlength': return pop('add', [pop('sub', [call('length', [T(0)], 'int'), call('length', [call('replace', [T(0), lit('|', 'string'), lit('', 'string')], 'string')], 'int')], 'int'), int(1)], 'int');
    case 'pathitem': case 'pathitemreverse': {
      const len = fn({ ...x, name: 'pathlength', a: [x.a[0]] });
      const at = x.name === 'pathitem' ? cast(q, 'int') : pop('add', [pop('sub', [len, cast(q, 'int')], 'int'), int(1)], 'int');
      // (Its position within the path: a part's at 0 or below is no part on some engines, an
      // error on others. Checking 1 <= at <= len preserves empty items like PATHITEM("||", 2) = ""
      // while returning BLANK past either end or for a blank path.)
      const within = x.name === 'pathitem'
        ? cond('and', [cond('ge', [at, int(1)]), cond('le', [at, len])])
        : cond('and', [cond('ge', [q, int(1)]), cond('ge', [at, int(1)])]);
      return caseOf([[within, call('split_part', [T(0), lit('|', 'string'), at], 'string')]], lit(null, 'string'), 'string');
    }
    case 'pathcontains': return coalesce(cond('gt', [call('strpos', [tcat(lit('|', 'string'), pop('nullif', [T(0), lit('', 'string')], 'string'), lit('|', 'string')), tcat(lit('|', 'string'), T(1), lit('|', 'string'))], 'int'), int(0)]), lit(false, 'bool'));
    case 'weekday': {
      const d = dow(asDatetime(p)), monday = call('mod', [pop('add', [d, int(6)], 'int'), int(7)], 'int');
      // (11: Monday 1 to Sunday 7, as 2: Power BI's WEEKDAY(DATE(2024, 1, 1), 11) is 1.)
      // 12 to 17: Tuesday 1 .. Sunday 1 (Power BI: WEEKDAY(DATE(2024, 1, 1), 12) is 7, 17 is 2); any
      // other type DAX's error (WEEKDAY(DATE(2024, 1, 1), 4) raises).
      const k = cast(q, 'int');
      const from = call('mod', [pop('add', [pop('sub', [monday, pop('sub', [k, int(11)], 'int')], 'int'), int(7)], 'int'), int(7)], 'int');
      return caseOf([
        [cond('eq', [k, int(1)]), pop('add', [d, int(1)], 'int')],
        [cond('eq', [k, int(2)]), pop('add', [monday, int(1)], 'int')],
        [cond('eq', [k, int(3)]), monday],
        [cond('and', [cond('ge', [k, int(11)]), cond('le', [k, int(17)])]), pop('add', [from, int(1)], 'int')],
      ], error("An argument of function 'WEEKDAY' has the wrong data type or has an invalid value.", 'int'), 'int');
    }
    // DATE: a year below 100 is that many years after 1900 (DATE(-1, 1, 1) is 1899-01-01); months past 12 or before 1 roll into the years around,
    // days past the month's end into the months after. A day before 1, or a year past 9999, is
    // DAX's error (Power BI's answers: DATE(2024, 3, 0) and DATE(10000, 1, 1) raise).
    case 'date': {
      const y = caseOf([[cond('le', [cast(p, 'int'), int(99)]), pop('add', [cast(p, 'int'), int(1900)], 'int')]], cast(p, 'int'), 'int');
      const v = call('add_days', [call('add_months', [call('make_date', [y, int(1), int(1)], 'date'), pop('sub', [cast(q, 'int'), int(1)], 'int')], 'date'), pop('sub', [cast(s, 'int'), int(1)], 'int')], 'date');
      const bad = [...(s.k === 'lit' && s.v >= 1 ? [] : [cond('lt', [cast(s, 'int'), int(1)])]), ...(p.k === 'lit' && p.v <= 9999 ? [] : [cond('gt', [cast(p, 'int'), int(9999)])])];
      return bad.length ? caseOf(bad.map(b => [b, error("DAX: An argument of function 'DATE' has the wrong data type or the result is too large or too small", 'date')]), v, 'date') : v;
    }
    // A time is a date and time on day zero; hours, minutes and seconds past a day carry, the
    // day they make dropped.
    case 'time': {
      // Of whole-number constants (no part past 32,767): the time itself, here.
      if ([p, q, s].every(a => a.k === 'lit' && Number.isInteger(a.v) && a.v >= 0 && a.v <= 32767)) {
        const t = ((p.v * 3600 + q.v * 60 + s.v) % 86400 + 86400) % 86400, two = n => String(n).padStart(2, '0');
        return lit(`1899-12-30 ${two(Math.floor(t / 3600))}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`, 'datetime');
      }
      const secs =pop('add', [pop('add', [pop('mul', [cast(p, 'int'), int(3600)], 'int'), pop('mul', [cast(q, 'int'), int(60)], 'int')], 'int'), cast(s, 'double')], 'double');
      const day = pop('sub', [secs, pop('mul', [lit(86400, 'int'), call('floor', [pop('div', [secs, lit(86400, 'int')], 'double')], 'double')], 'double')], 'double');
      const v = fromSerial(pop('div', [day, lit(86400, 'int')], 'double'));
      // A part past 32,767 is DAX's error (TIME(0, 0, 86399) raises; TIME(25, 0, 0) is 1:00).
      const over = [p, q, s].filter(a => !(a.k === 'lit' && typeof a.v === 'number' && a.v <= 32767)).map(a => cond('gt', [a, int(32767)]));
      return over.length ? domainError('TIME', over.reduce((x, y) => cond('or', [x, y])), v, 'datetime') : v;
    }
    case 'date_serial': return serialOf(p);
    case 'serial_date': return fromSerial(p);
    case 'roundup': { const k = call('power', [int(10), q], 'double'); return pop('div', [pop('mul', [call('sign', [p], 'int'), call('ceil', [g15(pop('mul', [call('abs', [p], 'double'), k], 'double'))], 'double')], 'double'), k], 'double'); }
    case 'rounddown': case 'trunc': { const k = call('power', [int(10), q], 'double'); return pop('div', [call('trunc', [g15(pop('mul', [p, k], 'double'))], 'double'), k], 'double'); }
    // CEILING and FLOOR to a multiple: of 0, 0; a positive number to a negative multiple, DAX's error.
    case 'ceiling': case 'floor': {
      const f = x.name === 'ceiling' ? 'ceil' : 'floor';
      if (!q) return call(f, [p], 'double');
      const v = caseOf([[cond('eq', [q, int(0)]), lit(0, 'double')]], pop('mul', [call(f, [g15(pop('div', [p, q], 'double'))], 'double'), q], 'double'), 'double');
      return domainError(x.name.toUpperCase(), cond('and', [cond('gt', [p, int(0)]), cond('lt', [q, int(0)])]), v, 'double');
    }
    // MROUND to 0 is 0; a number and a multiple of different signs, DAX's error.
    case 'mround': {
      const v = caseOf([[cond('eq', [q, int(0)]), lit(0, 'double')]], pop('mul', [halfAway(pop('div', [p, q], 'double')), q], 'double'), 'double');
      return domainError('MROUND', cond('lt', [pop('mul', [call('sign', [p], 'int'), call('sign', [q], 'int')], 'int'), int(0)]), v, 'double');
    }
    // FORMAT: a number or a date by a pattern (parsed: its sections, digits, separators, the
    // names of days and months), as text; COMBINEVALUES: values joined by a separator.
    // FORMAT: the pattern (parsed, as JSON) written out as standard functions (text.js).
    // (Its name and arguments kept beside: an engine with a FORMAT of its own may write that.)
    case 'format_number': return P.defined('format_number', a, DEF.formatNumber(a[0], JSON.parse(x.a[1].v), x.a[0].t));
    case 'format_date': return P.defined('format_date', a, DEF.formatDate(a[0], JSON.parse(x.a[1].v)));
    // In a culture (its name, the third argument): its separators, its dates' patterns and names.
    case 'dax_format_number': return P.defined('dax_format_number', a, DEF.formatNumber(a[0], JSON.parse(x.a[1].v), x.a[0].t, cultureNamed(x.a[2].v)));
    case 'dax_format_date': return P.defined('dax_format_date', a, DEF.formatDate(a[0], JSON.parse(x.a[1].v), cultureNamed(x.a[2].v)));
    case 'combinevalues': return DEF.combineValues(T(0), a.slice(1).map(asText));
    case 'year': case 'month': case 'day': case 'hour': case 'minute': case 'second': case 'quarter':
      // Of a number: its date's (a serial number); of anything else, the value as a date and time.
      // (A number's time to 1/300 of a second first, then its parts: SECOND(59.6 / 86400) is 59,
      // HOUR(0.999999) 23 and HOUR(0.99999999) the next day's 0: Power BI's answers.)
      return call(`extract_${x.name}`, [asDatetime(p)], 'int');
    case 'try_cast': return call('try_cast', [p], x.t);
    case 'cast': {
      const to = q?.v;
      // Text as a date: an ISO literal (YYYY-MM-DD) a cast; else parse_datetime (DAX's en-US
      // forms too: 3/5/2024, March 5, 2024), as each dialect reads it.
      // A literal of a day no month has (2024-02-30) is DAX's error, as the conversion raises it
      // (Power BI: ISERROR(DATEVALUE("2024-02-30")) is true).
      if (to === 'datetime' && p.t === 'string' && p.k === 'lit' && /^\d{4}-\d\d-\d\d([ T]\d\d:\d\d(:\d\d)?)?$/.test(p.v)) {
        const [y, m, d] = p.v.slice(0, 10).split('-').map(Number), day = new Date(Date.UTC(y, m - 1, d));
        return day.getUTCMonth() === m - 1 && day.getUTCDate() === d ? cast(p, to) : error(`DAX: cannot convert the text '${p.v}' to a date`, 'datetime');
      }
      if (to === 'datetime' && p.t === 'string') return textDate(p);
      if (to === 'string') return asText(p);
      // A date as a number is its serial number (days since 1899-12-30, the time a fraction of
      // one); a number as a date the date of that serial number.
      if (isDate(p.t) && isNum(to)) return to === 'double' ? serialOf(p) : cast(serialOf(p), to);
      if (to === 'datetime' && isNum(p.t)) return fromSerial(p);
      return ['int', 'double', 'decimal', 'bool', 'datetime'].includes(to) ? cast(p, to) : keep();
    }
    case 'add_interval': {
      const u = UNIT(s);
      if (u === 'day') return call('add_days', [p, q], x.t);
      if (u === 'week') return call('add_days', [p, pop('mul', [lit(7, 'int'), q], 'int')], x.t);
      if (u === 'month' || u === 'quarter' || u === 'year') return call('add_months', [p, u === 'month' ? q : pop('mul', [lit(u === 'year' ? 12 : 3, 'int'), q], 'int')], x.t);
      return keep();
    }
    case 'start_of': return ['month', 'quarter', 'year', 'day'].includes(UNIT(q)) ? call(`date_trunc_${UNIT(q)}`, [p], 'date') : keep();
    case 'end_of': {
      const u = UNIT(q);
      if (u === 'day') return call('date_trunc_day', [p], 'date');
      if (u !== 'month' && u !== 'quarter' && u !== 'year') return keep();
      // The last day: the start of the next one, less a day.
      const next = call('add_months', [call(`date_trunc_${u}`, [p], 'date'), lit(u === 'year' ? 12 : u === 'quarter' ? 3 : 1, 'int')], 'date');
      return call('add_days', [next, lit(-1, 'int')], 'date');
    }
    case 'eomonth': return call('add_days', [call('add_months', [call('date_trunc_month', [p], 'date'), pop('add', [q.k === 'lit' && q.t === 'int' ? q : cast(q, 'int'), lit(1, 'int')], 'int')], 'date'), lit(-1, 'int')], 'date');
    // Weeks that start on Sunday (as SQL Server's DATEDIFF counts them).
    case 'datediff': {
      if (UNIT(s) === 'week') return call('idiv', [call('date_diff_day', [call('add_days', [p, pop('neg', [dow(p)], 'int')], 'date'), call('add_days', [q, pop('neg', [dow(q)], 'int')], 'date')], 'int'), int(7)], 'int');
      return ['day', 'month', 'quarter', 'year', 'hour', 'minute', 'second'].includes(UNIT(s)) ? call(`date_diff_${UNIT(s)}`, [p, q], 'int') : keep();
    }
  }
  return keep();
}

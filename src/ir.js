// The intermediate form between DAX and SQL.
//
// A row is a RowRef: { id, cols: [{ name, lineage, t }], kind }. Every table that is
// iterated (SUMX, FILTER, an aggregate, a group) gets one, and expressions name its columns
// through it: { k:'col', row, ref } where ref is an index into row.cols or, for a row of a
// model table, the model column itself (which can be a column of a related table: RELATED).
//
// Scalars (all carry `t`, the type, and `nn`, true when the value can never be blank):
//   lit   { v }                       a constant; v null is BLANK()
//   param { v }                       a parameter marker ($1, $name), bound by the engine
//   col   { row, ref }
//   op    { op, a }                   DAX operators, with DAX's rules for blanks (passes/standard.js)
//   fn    { name, a }                 a function the dialect writes (see dialects/)
//   case  { w: [[cond, value]], e }
//   agg   { fn, src, row, arg, a }    an aggregate over the rows of table `src`, `arg`
//                                     evaluated on each (in `row`)
//   exists { src }
// Tables (all carry `cols`: [{ name, lineage, t }]; `base` when the rows are rows of a
// model table, which as a filter filters its expanded table):
//   scan     { table, ctx }          the rows of a model table that the filter context keeps
//   filter   { src, row, pred }
//   project  { src, row, items: [{ name, expr, lineage, t }], keep }
//   distinct { src }
//   group    { src, row, keys: [{ name, expr, lineage, t }], items: [{ name, expr, t }] }
//   cross    { srcs }     union / intersect / except { srcs }
//   rows     { rows: [[scalar]] }    a table constructor, ROW, DATATABLE
//   series   { start, end, step }
//   topn     { src, row, n, skip?, order: [{ expr, desc }] }
//   join     { left, right, on: [[i, j]], rest: [j], outer }   NATURALINNERJOIN and its kind
//   subindex { src, idx, row, on: [[i, j]], rest: [i], order }  SUBSTITUTEWITHINDEX
//   generate { left, lrow, right, outer }
//   sc       SUMMARIZECOLUMNS (see compiler.js)
//   shared   { src }                 a table VAR: written once when nothing outside it varies
//   onerow   { vals, cond }          one row of values when cond holds (VALUES of a column the
//                                    context binds to one value), else none
//   prefix   { vals, cond, src }     the rows of src after those values, when cond holds
//   paths    { key, parent }         a row per row of a parent-child table, over all its rows:
//                                    its key and PATH(key, parent), 64 levels at most

import { semantic } from './errors.js';

let nextId = 1;
export const newRow = (cols, kind = 'table', extra = {}) => ({ id: nextId++, cols, kind, ...extra });
export const rowOf = (src, kind) => newRow(src.cols, kind ?? (src.base ? 'scan' : 'table'), { base: src.base ?? null, src });

export const NUMERIC = new Set(['int', 'double', 'decimal']);
export const isNum = t => NUMERIC.has(t);
export const asciiUpper = s => s.replace(/[a-z]+/g, m => m.toUpperCase());

// The type of values of several types together, as a CASE gives them: numbers widen (whole
// to decimal to double); different kinds (a number and a text) are a variant.
export function unify(types) {
  const ts = [...new Set(types.filter(t => t && t !== 'blank'))];
  if (!ts.length) return 'blank';
  if (ts.length === 1) return ts[0];
  if (ts.every(isNum)) return ts.includes('double') ? 'double' : ts.includes('decimal') ? 'decimal' : 'int';
  if (ts.every(t => t === 'datetime' || t === 'date')) return 'datetime';
  return 'variant';
}

// --- scalars ---------------------------------------------------------------------------

export const lit = (v, t) => ({ k: 'lit', v, t: t ?? (v === null ? 'blank' : typeof v === 'boolean' ? 'bool'
  : typeof v === 'number' ? (Number.isInteger(v) ? 'int' : 'double') : 'string'), nn: v !== null });
export const BLANK = lit(null, 'blank');
// A parameter marker ($1, $name): a value of type t the engine binds when it runs the SQL, blank
// or not; written as it is (a dialect's param), read by nothing here.
export const param = (v, t) => ({ k: 'param', v, t, nn: false });
const ARITHMETIC = new Set(['add', 'sub', 'mul', 'div', 'pow', 'neg']);
export const TRUE = lit(true), FALSE = lit(false);

export function col(row, ref) {
  const c = typeof ref === 'number' ? row.cols[ref] : ref;
  return { k: 'col', row, ref, t: typeof ref === 'number' ? c.t : c.type, nn: false };
}

const isLit = (x, v) => x.k === 'lit' && (v === undefined || x.v === v);

export function op(o, ...a) {
  // Text in arithmetic is the number it reads as ("3" * 2 is 6), as VALUE gives.
  if (ARITHMETIC.has(o) && a.some(x => x.t === 'string')) a = a.map(x => (x.t === 'string' ? fn('value', [x], 'double', { nn: x.nn }) : x));
  // TRUE and FALSE in arithmetic are 1 and 0 (TRUE + TRUE is 2).
  if (ARITHMETIC.has(o) && a.some(x => x.t === 'bool')) a = a.map(x => (x.t === 'bool' ? (x.k === 'lit' ? lit(x.v ? 1 : 0) : fn('cast', [x, lit('int', 'string')], 'int', { nn: x.nn, strict: true })) : x));
  const [l, r] = a;
  // Arithmetic or a comparison of DAX's error known now is the error.
  const failed = !['and', 'or'].includes(o) && a.find(isError);
  if (failed) return fn('error', failed.a, ARITHMETIC.has(o) && o !== 'neg' ? 'double' : o === 'concat' ? 'string' : o === 'neg' ? l.t : 'bool');
  // Constants fold: the conditions ISFILTERED and its kind settle at compile time.
  if (o === 'and') {
    if (isLit(l, false) || isLit(r, false)) return FALSE;
    if (isLit(l, true)) return boolOf(r);
    if (isLit(r, true)) return boolOf(l);
  }
  if (o === 'or') {
    if (isLit(l, true) || isLit(r, true)) return TRUE;
    if (isLit(l, false)) return boolOf(r);
    if (isLit(r, false)) return boolOf(l);
  }
  if (o === 'not' && l.k === 'lit' && typeof l.v === 'boolean') return lit(!l.v);
  if (o === 'neg' && l.k === 'lit' && typeof l.v === 'number') return lit(-l.v, l.t);
  const fx = r && fixed(o, l.t, r.t);
  let t;
  if (fx) t = o === 'add' || o === 'sub' ? 'decimal' : 'double';
  else if (['eq', 'eqs', 'ne', 'lt', 'le', 'gt', 'ge', 'and', 'or', 'not', 'in'].includes(o)) t = 'bool';
  else if (o === 'concat') t = 'string';
  else if (o === 'div' || o === 'pow') t = 'double';
  else if (o === 'neg') t = l.t;
  // A date plus whole days is a date, plus any other number a date and time.
  else if ((o === 'add' || o === 'sub') && (l.t === 'datetime' || l.t === 'date')) t = r.t === 'blank' ? l.t : isNum(r.t) ? (r.t === 'int' ? l.t : 'datetime') : o === 'add' ? 'datetime' : 'double';
  // A blank plus a date is the date; a blank less one a number (minus its serial).
  else if ((o === 'add' || o === 'sub') && l.t === 'blank' && (r.t === 'datetime' || r.t === 'date')) t = o === 'add' ? r.t : 'double';
  else if (o === 'add' && isNum(l.t) && (r.t === 'datetime' || r.t === 'date')) t = l.t === 'int' ? r.t : 'datetime';
  else t = l.t === 'int' && r.t === 'int' ? 'int' : 'double';
  // Comparisons and logic never give a blank; + and - give one only when both sides do.
  const nn = t === 'bool' || o === 'concat' || (o === 'add' || o === 'sub') && (l.nn || r.nn)
    || (o === 'mul' || o === 'neg') && a.every(x => x.nn);
  const x = { k: 'op', op: o, a, t, nn };
  if (o === 'neg') return keepKinds(x, l);
  const kl = ['add', 'sub', 'mul', 'div'].includes(o) && kindOf(l), kr = kl && kindOf(r);
  if (kl && kr) {
    // A value of varying kind: the kind of the result row by row, and a fixed decimal's
    // rounding where the result is one.
    // (Only a decimal number's, or a numerator's: a fixed decimal of a whole number's kind where
    // it is blank stays a fixed decimal as a value summed or multiplied, as DAX types it.)
    if ((l.kinds && (l.t === 'double' || o === 'div')) || (r.kinds && r.t === 'double')) {
      const varies = l.varies || r.varies ? { varies: true } : {};
      if (o === 'add' || o === 'sub') return { ...x, t: x.t === 'int' ? 'double' : x.t, kinds: sumKind(l, r, kl, kr), ...varies };
      const k = o === 'mul' ? kase([[OR(AND(isK(kl, 1), notK(kr, 1)), AND(isK(kr, 1), notK(kl, 1))), lit(1, 'int')], [AND(isK(kl, 0), isK(kr, 0)), lit(0, 'int')]], lit(2, 'int'), 'int')
        : divKind(kl, kr);
      const raw = { ...x, t: 'double' };
      const exact = o === 'div' && tickDivision(l, r) ? fn('cydiv', a, 'decimal', { strict: true }) : raw;
      return { ...fixedIf(k, exact, raw), kinds: k, ...varies };
    }
    // A fixed decimal and a whole number added (or a decimal number), either blank: the
    // other's kind (Power BI: DIVIDE(2 + [Sales Amount], 7) is 2/7 unrounded where the sales
    // are blank: contoso fixed-branch probes). Only with a measure: of values written in the
    // query, the sum's one type (a blank SUMX of decimal numbers plus CALCULATE(SUMX(Amount)) / 12
    // is a decimal number, plus [Sales Amount] a fixed decimal: contoso fixed-blank probes).
    if ((o === 'add' || o === 'sub') && kl.v !== kr.v && !(l.nn && r.nn) && (readsMeasure(l) || readsMeasure(r))) {
      const v = fx && t !== 'decimal' ? currency(x) : x;
      return { ...v, kinds: sumKind(l, r, kl, kr) };
    }
  }
  if (o === 'div' && l.t === 'decimal' && (fx || r.t === 'blank')) return fn('cydiv', a, 'decimal', { strict: true });
  return fx && t !== 'decimal' ? currency(x) : x;
}
// A quotient or product of kind k (kindOf): a fixed decimal's four places where k is one, its
// `exact` value rounded (cydiv's), else `raw`. (`fixedif`: its test marked `kind`, no value of the
// query's: lower.js ghostVariant reads none of it.)
export function fixedIf(k, exact, raw) {
  const test = isK(k, 1);
  const fixed = exact.t === 'decimal' ? exact : currency(exact);
  if (test.k === 'lit') return test.v ? fixed : raw;
  return fn('fixedif', [{ ...test, kind: true }, fixed, raw], 'double');
}
// A measure selected against a whole number still holds exact ticks. A branch already
// widened to double does not: multiplying its amount by 10000 cannot recover them.
export const tickDivision = (a, b) => !b.kinds && (b.t === 'int' || (a.t === 'decimal' && b.t === 'double'));
// The kind of a quotient of kinds kl and kr: a fixed decimal by a number is one, else a decimal number.
export const divKind = (kl, kr) => kase([[AND(isK(kl, 1), notK(kr, 1)), lit(1, 'int')]], lit(2, 'int'), 'int');
// Kinds (kindOf) compared, folded where they are constants.
const isK = (k, n) => (k.k === 'lit' ? lit(k.v === n) : op('eq', k, lit(n, 'int')));
const notK = (k, n) => (k.k === 'lit' ? lit(k.v !== n) : op('ne', k, lit(n, 'int')));
const AND = (p, q) => op('and', p, q), OR = (p, q) => op('or', p, q);
// The kind of a sum: the wider of the two (a whole number, then a fixed decimal, then a decimal
// number), or the one of them not blank.
function sumKind(l, r, kl, kr) {
  const wide = kl.k === 'lit' && kr.k === 'lit' ? lit(Math.max(kl.v, kr.v), 'int') : kase([[op('gt', kl, kr), kl]], kr, 'int');
  const blank = v => fn('isblank', [v], 'bool', { nn: true });
  return kase([...(l.nn ? [] : [[blank(l), kr]]), ...(r.nn ? [] : [[blank(r), kl]])], wide, 'int');
}
// A fixed decimal (currency) with a number, as DAX types it: + and - with a whole number or
// another fixed decimal are one; * by a whole or decimal number (either side), and / by one,
// are one too, rounded to its four places (half away from zero).
// Division rounds a quotient of ten-thousandths (`cydiv`), not of amounts. Two of them
// multiplied or divided, and one with a decimal number added, give a decimal number.
const fixed = (o, a, b) => {
  const n = t => t === 'int' || t === 'double';
  if (o === 'add' || o === 'sub') return (a === 'decimal' || b === 'decimal') && [a, b].every(t => t === 'decimal' || t === 'int');
  if (o === 'mul') return (a === 'decimal' && n(b)) || (n(a) && b === 'decimal');
  return o === 'div' && a === 'decimal' && n(b);
};
export const currency = x => fn('currency', [x], 'decimal', { strict: true });

// A number's kind, as Power BI sorts equal numbers of different kinds (TOPN and ORDER BY): a
// whole number before a fixed decimal before a decimal number, ascending (contoso topn-blank:
// MAX([Line Value], [Red Sales]) is the fixed decimal 4350 where [Line Value] is blank, below the
// decimal number 4350 of the other colors). `kinds` on a value: its kind row by row, where it
// varies (IF and SWITCH of two kinds, MAX and MIN; `varies` where the value's own type is either,
// as MAX's is, not one as IF's); else its type's. -> an int expression, or null (no number).
const KIND = { int: 0, decimal: 1, double: 2 };
export const kindOf = x => x.kinds ?? (x.t in KIND ? lit(KIND[x.t], 'int') : null);
// `x` a function of `v` that keeps its kind (ABS, a whole number added).
// Whether a value reads a measure (compiler measureRef marks one `measure`): an IF or SWITCH of
// branches that do not is of their one type (kase).
export function readsMeasure(x, seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return false;
  seen.add(x);
  if (x.measure) return true;
  if (Array.isArray(x)) return x.some(y => readsMeasure(y, seen));
  return ['a', 'w', 'e', 'arg'].some(k => readsMeasure(x[k], seen));
}
// A branch an IF or SWITCH keeps where its condition is known now, of the type of all its
// branches when none reads a measure (kase).
export function widen(v, others) {
  if (!isNum(v.t) || others.some(o => !o || !isNum(o.t) && o.t !== 'blank') || [v, ...others].some(y => readsMeasure(y))) return v;
  const u = unify([v.t, ...others.map(o => o.t)]);
  return u === v.t ? v : fn('cast', [v, lit(u, 'string')], u, { strict: true, nn: v.nn });
}
export const keepKinds = (x, v) => (v?.kinds && isNum(x.t) ? { ...x, kinds: v.kinds, ...(v.varies ? { varies: true } : {}) } : x);

// Compare a variant by its selected DAX type. Native VARIANT sort order
// distinguishes differently stored numeric types that DAX compares as numbers.
export function compareVariant(o, a, b) {
  const cmp = (l, r) => compareVariant(o, l, r);
  if (a.k === 'case' && a.t === 'variant') return kase(a.w.map(([c, v]) => [c, cmp(v, b)]), cmp(a.e, b));
  if (b.k === 'case' && b.t === 'variant') return kase(b.w.map(([c, v]) => [c, cmp(a, v)]), cmp(a, b.e));
  // A COALESCE of a text and a number is the first value that is no blank, of its own kind
  // (COALESCE([a text measure], 0) > 10 compares 0 where the text is blank: patterns
  // blind20261207x47751818213-0065).
  const split = x => kase(x.a.slice(0, -1).map(v => [op('not', fn('isblank', [v], 'bool', { nn: true })), v]), x.a.at(-1), 'variant');
  if (a.k === 'fn' && a.name === 'coalesce' && a.t === 'variant') return cmp(split(a), b);
  if (b.k === 'fn' && b.name === 'coalesce' && b.t === 'variant') return cmp(a, split(b));
  // A text is above every number and date, a logical above every text (Power BI: a MAXX of a
  // text > 100 and > a date, < TRUE() and < FALSE(): patterns variant-text-maxx-compare probes).
  const textLeft = a.t === 'string';
  const under = t => isNum(t) || t === 'date' || t === 'datetime';
  const other = textLeft ? b.t : a.t;
  if ((textLeft || b.t === 'string') && (under(other) || other === 'bool')) {
    const text = textLeft ? a : b;
    const above = (textLeft === under(other)) ? o === 'gt' || o === 'ge' : o === 'lt' || o === 'le';
    const ordered = lit(o === 'ne' || above);
    return text.nn ? ordered : kase([[fn('isblank', [text], 'bool'), textLeft ? op(o, BLANK, b) : op(o, a, BLANK)]], ordered);
  }
  return op(o, a, b);
}

// An inline numeric IF keeps the selected branch's fixed-decimal arithmetic.
// Rounding on the CASE result instead would round the double branches as well.
export function branchArithmetic(o, l, r) {
  if (l.branchArithmetic) return kase(l.w.map(([c, v]) => [c, branchArithmetic(o, v, r)]), branchArithmetic(o, l.e, r));
  if (r.branchArithmetic) return kase(r.w.map(([c, v]) => [c, branchArithmetic(o, l, v)]), branchArithmetic(o, l, r.e));
  return op(o, l, r);
}
// The value of a constant: a literal, or numbers and logicals compared or combined by
// operators. Undefined when it is not one, or not one worked out here (a blank or a text
// inside, a division by zero), which then stays to SQL.
export function valueOf(x) {
  if (x.k === 'lit') return x.v;
  if (x.k !== 'op') return undefined;
  const [l, r] = x.a.map(valueOf);
  const num = v => typeof v === 'number', logical = v => typeof v === 'boolean';
  const one = x.a.length === 1;
  const nums = num(l) && (one || num(r)), logicals = logical(l) && (one || logical(r));
  switch (x.op) {
    case 'not': return logicals ? !l : undefined;
    case 'bool': return logicals ? l : nums ? l !== 0 : undefined;
    case 'and': return logicals ? l && r : undefined;
    case 'or': return logicals ? l || r : undefined;
    case 'neg': return nums ? -l : undefined;
    case 'add': return nums ? l + r : undefined;
    case 'sub': return nums ? l - r : undefined;
    case 'mul': return nums ? l * r : undefined;
    case 'div': return nums && r !== 0 ? l / r : undefined;
    case 'eq': case 'eqs': return nums || logicals ? l === r : undefined;
    case 'ne': return nums || logicals ? l !== r : undefined;
    case 'lt': return nums ? l < r : undefined;
    case 'le': return nums ? l <= r : undefined;
    case 'gt': return nums ? l > r : undefined;
    case 'ge': return nums ? l >= r : undefined;
  }
  return undefined;
}
const boolOf = x => x.t === 'bool' && x.nn ? x : { k: 'op', op: 'bool', a: [x], t: 'bool', nn: true };

// `strict`: the function gives a blank when its first argument is blank (and on a constant
// blank, is one).
// The arguments of a function that are dates: text there is the date it reads as, as DATEVALUE gives.
// DAX's error, a constant (ERROR("…") or one known when compiling).
export const isError = x => x?.k === 'fn' && x.name === 'error' && x.a[0]?.k === 'lit';
// What VALUE reads (passes/standard.js textValue): a number ("1,000", "$5", "(3)"), a date
// (YYYY-MM-DD, M/D/YYYY) or a time of day.
const readsAsNumber = v => {
  const s = v.replace(/^ +| +$/g, ''), n = s.replaceAll(',', '').replaceAll('$', '');
  return /^[-+]?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][-+]?[0-9]+)?$/.test(/^\(.*\)$/.test(n) ? n.slice(1, -1) : n)
    || /^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$/.test(s) || /^[0-9]{1,2}\/[0-9]{1,2}\/[0-9]{4}$/.test(s) || /^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})? ?([AaPp][Mm])?$/.test(s);
};
const FAILS_WITH = new Set(['value', 'divide', 'cydivide', 'cydiv', 'currency', 'cast']);
const DATE_ARGS = { year: [0], month: [0], day: [0], hour: [0], minute: [0], second: [0], quarter: [0], weekday: [0], weeknum: [0],
  eomonth: [0], add_interval: [0], datediff: [0, 1] };
export const fn = (name, a, t, { nn = false, strict = false } = {}) => {
  // A text constant read as a number that is none (not a number, a date or a time) is DAX's
  // error, and so is a division or a conversion of one: known now, it is written where its value
  // is taken (a branch never taken compares or divides by nothing), not in a value computed
  // before it (patterns blind20261207-0012: DIVIDE by a label, "Total", in a branch never taken).
  if (name === 'value' && a[0]?.k === 'lit' && typeof a[0].v === 'string' && !readsAsNumber(a[0].v))
    return fn('error', [lit('DAX: Cannot convert value of type Text to type Number', 'string')], t);
  if (FAILS_WITH.has(name) && a.some(isError)) return fn('error', a.find(isError).a, t);
  if (DATE_ARGS[name]?.some(i => a[i]?.t === 'string'))
    a = a.map((x, i) => (DATE_ARGS[name].includes(i) && x.t === 'string' ? fn('cast', [x, lit('datetime', 'string')], 'datetime', { strict: true }) : x));
  return strict && a[0]?.k === 'lit' && a[0].v === null ? lit(null, t) : ({ k: 'fn', name, a, t, nn, strict });
};
// IF and SWITCH: the type is that of all their branches; the value is the branch's, of its own
// kind (`kinds`, kindOf), where their kinds differ: Power BI types a number as it is computed,
// not as written (DIVIDE(IF(…, [Sales Amount], [Return Rate]), 7) is rounded to four places
// where the fixed decimal is taken, the condition known only when run or ISINSCOPE's: contoso
// fixed-branch probes).
export function kase(w, e, t) {
  const given = !!t;
  w = w.filter(([c]) => !isLit(c, false) && !(c.k === 'lit' && c.v === null));
  const first = w.findIndex(([c]) => isLit(c, true));
  if (first === 0) return w[0][1];
  if (first > 0) { e = w[first][1]; w = w.slice(0, first); }
  e ??= BLANK;
  if (!w.length) return e;
  const all = [...w.map(x => x[1]), e];
  t ??= unify(all.map(x => x.t));
  const x = { k: 'case', w, e, t, nn: all.every(x => x.nn) };
  // Branches none of which reads a measure are of the one type, the widest (Power BI: contoso
  // probes fixed-mix, fixed-unify: IF(.., SUM(Amount), AVERAGE(Qty)) / 7 is not rounded,
  // IF(.., [Sales Amount], AVERAGE(Qty)) / 7 is).
  if (!given && isNum(t) && all.some(v => readsMeasure(v))) {
    const ks = all.map(v => (v.t === 'blank' ? null : kindOf(v)));
    const known = ks.filter(Boolean);
    if (known.length && !known.every(k => k.k === 'lit' && known[0].k === 'lit' && k.v === known[0].v)) {
      const k = v => ks[all.indexOf(v)] ?? known[0];
      x.kinds = kase(w.map(([c, v]) => [c, k(v)]), k(e), 'int');
    }
  }
  // A branch's DAX type (`dax`) and the type a measure of it declares (`decl`) carry over.
  const typed = key => all.some(v => v[key]) ? { [key]: unify(all.map(v => v[key] ?? v.dax ?? v.t)) } : {};
  return { ...x, ...typed('dax'), ...typed('decl') };
}
export const agg = (f, src, row, arg, t, a = []) => ({ k: 'agg', fn: f, src, row, arg, a, t, nn: false });
export const exists = src => ({ k: 'exists', src, t: 'bool', nn: true });

// --- tables ----------------------------------------------------------------------------

export const scan = (table, ctx) => ({ k: 'scan', table, ctx, base: table,
  cols: table.columns.map(c => ({ name: c.name, lineage: c, t: c.type })) });

// The rows of `src` an expression keeps. A filter, a TOPN and a CALCULATETABLE keep the rows
// what they were, so a table of a model's rows stays one.
export const filter = (src, row, pred) => isLit(pred, true) ? src : ({ k: 'filter', src, row, pred, cols: src.cols, base: src.base });

export function project(src, row, items, keep = false) {
  const cols = [...(keep ? src.cols : []), ...items.map(i => ({ name: i.name, lineage: i.lineage ?? null, t: i.t ?? i.expr.t,
    ...(i.named && i.lineage ? { named: true } : {}),
    ...(i.expr?.dax ? { dax: i.expr.dax } : {}) }))];
  return { k: 'project', src, row, items, keep, cols, base: keep ? src.base : null };
}
// Distinct rows of a model table are still rows of it.
export const distinct = src => src.k === 'distinct' ? src : ({ k: 'distinct', src, cols: src.cols, base: src.base ?? null });

// A column of a row as an item: it keeps its lineage.
export const itemOf = (row, ref, name) => {
  const c = typeof ref === 'number' ? row.cols[ref] : null;
  return { name: name ?? (c ? c.name : ref.name), expr: col(row, ref), lineage: c ? c.lineage : ref, t: c ? c.t : ref.type, named: c?.named };
};

// The values of some model columns that the filter context keeps (VALUES, SUMMARIZE).
// Where the context binds the one column to a value (a group key, a context transition),
// that is the value, when a row holds it: a table of one row, with no scan to group.
// With `blank` (VALUES and ALL, not DISTINCT and ALLNOBLANKROW), the table's blank row is one
// of them when it has one. `unmatched`: as withBlank's.
export function values(table, ctx, columns, scanOf, blank = false, unmatched = true) {
  const src = scanOf(table, ctx);
  if (columns.length === 1) {
    const b = ctx.filters.find(f => f.kind === 'bind' && f.cols[0] === columns[0]);
    if (b) {
      let cond = exists(src);
      if (blank) cond = op('or', cond, op('and', fn('isblank', [b.val], 'bool', { nn: true }), { k: 'blankexists', table, ctx, unmatched, t: 'bool', nn: true }));
      return oneRow([b.val], cond, [columns[0]]);
    }
  }
  const row = rowOf(src);
  const out = distinct(project(src, row, columns.map(c => itemOf(row, c))));
  return blank ? withBlank(out, table, ctx, unmatched) : out;
}

// The rows of `src` (of model table `table`, or values of its columns) and the table's blank
// row, as the filter context `ctx` leaves it.
// `lineage`: the columns of the table the blank row is read as (TREATAS may rename `cols`).
// `unmatched`: whether a filter that comes back from a many side keeps the blank row when the
// many side's rows it keeps have keys the table lacks (VALUES lists it; DISTINCTCOUNT, which
// counts the table's rows, does not).
export const withBlank = (src, table, ctx, unmatched = true) => ({ k: 'withblank', src, table, ctx, unmatched, cols: src.cols, base: src.base,
  lineage: src.cols.map(c => c.lineage) });

// A table of one row, the values `vals` in columns of lineage `lineages`, when `cond` holds;
// of no row when it does not.
export const oneRow = (vals, cond, lineages) => ({ k: 'onerow', vals, cond, base: null,
  cols: lineages.map(l => ({ name: l.name, lineage: l, t: l.type })) });

// The rows of `src`, each with the values `vals` before it, when `cond` holds: a CROSSJOIN of
// a one-row table and another.
export const prefix = (vals, cond, lineages, src) => ({ k: 'prefix', vals, cond, src, base: null,
  cols: [...lineages.map(l => ({ name: l.name, lineage: l, t: l.type })), ...src.cols] });

// The paths of a parent-child hierarchy (PATH): columns key and path, one table per pair of
// columns, so that a query writes them once.
// PATH's levels: a row deeper in its hierarchy than this has no path (README, DESIGN.md).
export const PATH_LEVELS = 64;
const _paths = new WeakMap();
export function paths(key, parent) {
  let m = _paths.get(key);
  if (!m) _paths.set(key, m = new Map());
  if (!m.has(parent)) m.set(parent, { k: 'paths', key, parent, base: null,
    cols: [{ name: 'key', lineage: null, t: key.type }, { name: 'path', lineage: null, t: 'string' }] });
  return m.get(parent);
}

export function dateLit(v) {
  const m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?$/.exec(v.trim());
  if (!m) throw semantic(`"${v}" is not a date (expected dt"YYYY-MM-DD")`);
  const p = n => String(n).padStart(2, '0');
  const d = `${m[1]}-${p(m[2])}-${p(m[3])}`;
  return lit(m[4] ? `${d} ${p(m[4])}:${m[5]}:${m[6] ?? '00'}` : d, 'datetime');
}

// The type of a column of values of these types, as a table constructor or UNION types it:
// numbers the widest; text with anything, text ({1, "a"} is "1", "a"); dates with numbers,
// numbers (their serial numbers).
export function columnType(types) {
  const ts = types.filter(x => x && x !== 'blank');
  if (!ts.length) return 'blank';
  if (ts.every(t => t === ts[0])) return ts[0];
  if (ts.every(isNum)) return unify(ts);
  if (ts.includes('string')) return 'string';
  if (ts.every(t => isNum(t) || t === 'datetime' || t === 'date')) return 'double';
  return ts[0];
}
export function rowsTable(names, rows) {
  // A column's type: its values', numbers of several types the widest ({1, 2.5} is decimal).
  const t = names.map((n, i) => columnType(rows.map(r => r[i].t)));
  // A date in a column of numbers is its serial number.
  rows = rows.map(r => r.map((v, i) => (isNum(t[i]) && (v.t === 'datetime' || v.t === 'date') ? fn('date_serial', [v], 'double', { strict: true }) : v)));
  return { k: 'rows', rows, cols: names.map((name, i) => ({ name, lineage: null, t: t[i] })), base: null };
}

// --- analysis --------------------------------------------------------------------------

// The rows an expression or a table reads from outside itself: the correlation of its SQL.
const _free = new WeakMap();
export function freeRows(x) {
  if (!x || typeof x !== 'object') return EMPTY;
  if (_free.has(x)) return _free.get(x);
  _free.set(x, EMPTY);   // a cycle (there should be none) reads as closed
  const out = new Set();
  const add = y => { for (const id of freeRows(y)) out.add(id); };
  const bound = new Set();
  switch (x.k) {
    case 'lit': case 'param': break;
    case 'col': out.add(x.row.id); break;
    case 'op': case 'fn': x.a.forEach(add); break;
    case 'case': x.w.forEach(([c, v]) => { add(c); add(v); }); add(x.e); break;
    case 'agg': add(x.src); add(x.arg); x.a.forEach(add); x.order?.forEach(o => add(o.expr)); bound.add(x.row?.id); break;
    case 'insub': x.e.forEach(add); add(x.src); break;
    case 'exists': add(x.src); break;
    case 'scan': for (const f of x.ctx.filters) addFilter(f, add, bound); break;
    case 'filter': add(x.src); add(x.pred); bound.add(x.row.id); break;
    case 'project': add(x.src); x.items.forEach(i => add(i.expr)); bound.add(x.row.id); break;
    case 'distinct': case 'shared': case 'densify': add(x.src); break;
    case 'group': add(x.src); x.keys.forEach(i => add(i.expr)); x.items.forEach(i => add(i.expr)); bound.add(x.row.id); break;
    case 'cross': case 'union': case 'intersect': case 'except': x.srcs.forEach(add); break;
    case 'rows': x.rows.forEach(r => r.forEach(add)); break;
    case 'series': add(x.start); add(x.end); add(x.step); break;
    case 'paths': break;
    case 'topn': add(x.src); add(x.n); add(x.skip); x.order.forEach(o => add(o.expr)); bound.add(x.row.id); break;
    case 'join': add(x.left); add(x.right); break;
    case 'subindex': add(x.src); add(x.idx); x.order.forEach(o => add(o.expr)); bound.add(x.row.id); break;
    case 'generate': add(x.left); add(x.right); bound.add(x.lrow.id); break;
    case 'sc': add(x.ctx0 && { k: 'scan', ctx: x.ctx0 }); x.levels.forEach(l => l.items.forEach(i => add(i.expr))); bound.add(x.keyRow.id); break;
    case 'currentgroup': break;
    case 'rankw': add(x.fallback); break;
    case 'runsum': add(x.src); break;
    case 'onerow': x.vals.forEach(add); add(x.cond); break;
    case 'withblank': add(x.src); add({ k: 'scan', ctx: x.ctx }); break;
    case 'blankexists': add({ k: 'scan', ctx: x.ctx }); break;
    case 'window': case 'wrank':
      add(x.rel); x.order.forEach(o => add(o.expr)); x.parts.forEach(add); x.match.forEach(m => add(m.val)); add(x.unbound?.table);
      [x.delta, x.pos, x.from, x.to].forEach(add); bound.add(x.row.id); break;
    case 'prefix': x.vals.forEach(add); add(x.cond); add(x.src); break;
    default: throw new Error(`freeRows: ${x.k}`);
  }
  for (const id of bound) out.delete(id);
  const res = out.size ? out : EMPTY;
  _free.set(x, res);
  return res;
}
const EMPTY = new Set();
function addFilter(f, add, bound) {
  if (f.kind === 'bind') { add(f.val); add(f.guard); }
  else if (f.kind === 'pred') { add(f.pred); bound.add(f.row.id); }
  else add(f.src);
}

// Whether an expression holds an aggregate (a subquery in SQL).
export function heavy(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'agg' || x.k === 'exists') return true;
  if (x.k === 'op' || x.k === 'fn') return x.a.some(heavy);
  if (x.k === 'case') return x.w.some(([c, v]) => heavy(c) || heavy(v)) || heavy(x.e);
  return false;
}

// The positions of the columns of row `row` that an expression or table reads.
export function rowRefs(x, rowId, out = new Set(), seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return out;
  seen.add(x);
  // A column holds no expression; its ref may be the model's column, whose table reaches parsed DAX.
  if (x.k === 'col') { if (x.row.id === rowId) out.add(x.ref); return out; }
  for (const [k, v] of Object.entries(x)) {
    if (k === 'row' || k === 'lrow' || k === 'cols' || (k === 'table' && !v?.k) || k === 'base' || k === 'lineage') continue;
    if (k === 'ctx') { for (const f of v.filters) rowRefs(f, rowId, out, seen); continue; }
    if (Array.isArray(v)) v.forEach(y => rowRefs(y, rowId, out, seen));
    else if (v && typeof v === 'object') rowRefs(v, rowId, out, seen);
  }
  return out;
}

// A column a table function names like a column of a table ("'Table'[Column]", "Table[Column]"):
// DAX calls it Table[Column], and a query can name it so. -> { table, name } or null.
export function qualifiedName(name) {
  const m = /^(?:'((?:[^']|'')+)'|([^'[\]]+))\[(.+)\]$/.exec(String(name));
  return m ? { table: (m[1] ?? m[2]).replace(/''/g, "'"), name: m[3] } : null;
}

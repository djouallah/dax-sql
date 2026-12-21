// Functions of values: logic, math, text, dates, conversion. Each becomes an `fn` node the
// dialect writes (dialects/base.js lists the names), or a CASE.
import * as ir from '../ir.js';
import { semantic, unsupported } from '../errors.js';
import { dateLit } from '../ir.js';
import { numberFormat, dateFormat, formatKind, isNamedDate, fracDigits, culture, culturePattern } from '../format.js';

const s = (c, a, env) => c.scalar(a, env);
const opt = (c, a, env, dflt) => (a && a.k !== 'empty' ? c.scalar(a, env) : dflt);

// A function of its arguments' values: blank in, blank out (`strict`) unless said otherwise.
// A count a text function takes (LEFT's, MID's start and length): a number rounded to a whole
// one, half away from zero (Power BI: LEFT("abc", 1.9) is "ab", RIGHT("abc", 2.5) "abc").
const whole = v => {
  if (v.t === 'int' || !ir.isNum(v.t)) return v;
  if (v.k === 'lit' && typeof v.v === 'number') return ir.lit(Math.sign(v.v) * Math.round(Math.abs(v.v)), 'int');
  return ir.fn('cast', [ir.fn('round', [v, ir.lit(0)], 'double', { strict: true }), ir.lit('int', 'string')], 'int', { strict: true, nn: v.nn });
};
// dates: a date or a datetime is its serial number, as for a number function in DAX (Power BI:
// SIGN, EVEN, ODD, MROUND, CEILING, FLOOR of one: patterns date-math probes).
const plain = (name, t, { arity, strict = true, nn = false, numeric = false, dates = numeric, counts = [] } = {}) => (c, args, env) => {
  if (arity != null && args.length < arity) throw semantic(`${name.toUpperCase()} needs ${arity} argument(s)`);
  const a = args.map((x, i) => {
    const v = numeric ? num(s(c, x, env)) : s(c, x, env);
    if (counts.includes(i)) return whole(v);
    return dates ? serial(c, v) : v;
  });
  return ir.fn(name, a, typeof t === 'function' ? t(a) : t, { strict, nn });
};
const serial = (c, v) => (c.options.daxDates && (v.t === 'date' || v.t === 'datetime') ? ir.fn('date_serial', [v], 'double', { strict: true }) : v);
const first = a => (ir.isNum(a[0].t) ? a[0].t : 'double');
// Text where a number goes is the number it reads as, as in arithmetic (a text measure, blank
// at the grand total: patterns blind20261206x47654918857-0050, ROUND of one).
const num = x => (x.t === 'string' ? ir.fn('value', [x], 'double', { nn: x.nn }) : x);
const both = a => (a.every(x => x.t === 'int') ? 'int' : 'double');

// The type of a branch a condition known now leaves out (it still types IF and SWITCH, as in
// DAX), or none when it does not compile here. DAX's own errors in it are still errors: Power BI
// checks the branch an ISINSCOPE leaves out (CROSSJOIN of a column twice, SUMMARIZE by a column
// its table does not reach: tpcds blind20261207x47740273037-0100, patterns -0004).
const branchOf = (c, a, env) => {
  if (!a || a.k === 'empty') return null;
  try { return s(c, a, env); } catch (e) { if (e.code === 'SEMANTIC') throw e; return null; }
};

// A condition that is a constant (TRUE(), 1 = 2: literals, and operators and this module's
// functions of values on them; nothing of the model, the query or its context) is settled
// before DAX types anything: the IF is the branch it takes, of that branch's type, and a
// SWITCH leaves out the branches it rules out, types and all.
function constant(a) {
  switch (a?.k) {
    case 'num': case 'str': case 'bool': case 'date': case 'empty': return true;
    case 'neg': case 'not': return constant(a.e);
    case 'bin': return constant(a.l) && constant(a.r);
    case 'call': return Object.hasOwn(scalar, a.fn) && a.args.every(constant);
    default: return false;
  }
}
// The value of a condition that is a constant, or undefined.
const settled = (x, ...asts) => (asts.every(constant) ? ir.valueOf(x) : undefined);
const holds = v => v === true || (typeof v === 'number' && v !== 0);

function iff(c, args, env) {
  const cond = s(c, args[0], env);
  const v = settled(cond, args[0]);
  if (v !== undefined) return holds(v) ? s(c, args[1], env) : opt(c, args[2], env, ir.BLANK);
  // A condition known now, in this context (ISFILTERED, ISINSCOPE), keeps one side, of its own
  // type or of both sides' (ir.widen, as ir.kase has them); the other is compiled for that and
  // for DAX's errors in it.
  if (cond.k === 'lit') {
    const yes = holds(cond.v);
    const kept = yes ? s(c, args[1], env) : opt(c, args[2], env, ir.BLANK);
    const other = branchOf(c, args[yes ? 2 : 1], env);
    return other ? ir.widen(kept, [other]) : kept;
  }
  return ir.kase([[cond, s(c, args[1], env)]], opt(c, args[2], env, ir.BLANK));
}

// SWITCH matches its value as == does: a blank only a blank (Power BI: SWITCH(BLANK(), 0, "zero",
// "else") is "else", SWITCH(0, BLANK(), "blank", "else") too).
function switchFn(c, args, env) {
  const e = s(c, args[0], env), w = [], left = [];
  const isTrue = e.k === 'lit' && e.v === true;
  let i = 1, ruled = false;
  for (; i + 1 < args.length; i += 2) {
    const v = s(c, args[i], env);
    // (Matched as == matches: a blank only a blank, no 0 or "": SWITCH(BLANK(), 0, …) is no 0.)
    const cond = isTrue ? v : ir.op('eqs', e, v);
    const known = settled(cond, args[0], args[i]);
    if (known !== undefined) {
      ruled = holds(known);
      if (ruled) { w.push([ir.TRUE, s(c, args[i + 1], env)]); break; }
      continue;   // a constant rules this branch out
    }
    if (cond.k === 'lit') {
      if (cond.v === true) { w.push([ir.TRUE, s(c, args[i + 1], env)]); break; }
      left.push(branchOf(c, args[i + 1], env));   // never this branch
      continue;
    }
    w.push([cond, s(c, args[i + 1], env)]);
  }
  const done = w.at(-1)?.[0] === ir.TRUE;
  if (done && !ruled) for (let j = i + 2; j < args.length; j += 2) left.push(branchOf(c, args[j + 1 < args.length ? j + 1 : j], env));
  const els = i < args.length && !done ? s(c, args[i], env) : ir.BLANK;
  const x = ir.kase(w, els), others = left.filter(Boolean);
  return others.length ? ir.widen(x, others) : x;
}

function logical(o) {
  return (c, args, env) => {
    if (args.length !== 2) throw semantic(`${o.toUpperCase()} takes two arguments (use && or || for more)`);
    const a = args.map(x => s(c, x, env));
    {
      // An OR already true (AND already false) needs no result from an invalid comparison.
      const bad = a.findIndex(v => v.k === 'op' && ['lt', 'le', 'gt', 'ge', 'eq', 'ne'].includes(v.op)
        && v.a.some(x => x.t === 'string') && v.a.some(x => ir.isNum(x.t)));
      if (bad >= 0) {
        const fail = ir.fn('error', [ir.lit('DAX: comparison operations do not support comparing text with a number')], 'bool');
        return o === 'or' ? ir.kase([[a[1 - bad], ir.TRUE]], fail) : ir.kase([[a[1 - bad], fail]], ir.FALSE);
      }
    }
    return ir.op(o, ...a);
  };
}

function coalesce(c, args, env) {
  const a = args.map(x => s(c, x, env));
  const k = a.findIndex(x => x.nn);
  const used = k >= 0 ? a.slice(0, k + 1) : a;
  if (used.length === 1) return used[0];
  return ir.fn('coalesce', used, ir.unify(used.map(x => x.t)), { nn: k >= 0 });
}

function divide(c, args, env) {
  // Text divided is the number it reads as, as with / (a text measure, blank here: patterns
  // blind20261206x47653105119-0050).
  const a = num(s(c, args[0], env)), b = num(s(c, args[1], env)), alt = opt(c, args[2], env, null);
  // A blank divided is blank, the divisor not read (Power BI: DIVIDE(BLANK(), "Total") is blank).
  if (a.k === 'lit' && a.v === null) return ir.lit(null, 'double');
  // A value of varying kind (ir.kindOf): / as ir.op has it, row by row, a blank or zero divisor DIVIDE's.
  if ((a.kinds || (b.kinds && b.t === 'double')) && ir.kindOf(a) && ir.kindOf(b)) {
    const k = ir.divKind(ir.kindOf(a), ir.kindOf(b)), args = alt ? [a, b, alt] : [a, b];
    const raw = ir.fn('divide', args, 'double');
    const exact = b.t === 'int' && !b.kinds ? ir.fn('cydivide', args, 'double') : raw;
    return { ...ir.fixedIf(k, exact, raw), kinds: k, ...(a.varies || b.varies ? { varies: true } : {}) };
  }
  // A fixed decimal divided by a number is one, as with /: by a whole number, the exact
  // quotient rounded (cydivide).
  const fixed = a.t === 'decimal' && (b.t === 'int' || b.t === 'double') && (!alt || ['int', 'decimal', 'blank'].includes(alt.t));
  const q = ir.fn(fixed && b.t === 'int' ? 'cydivide' : 'divide', alt ? [a, b, alt] : [a, b], 'double');
  return fixed ? ir.currency(q) : q;
}

function isBlank(c, args, env) { return ir.fn('isblank', [s(c, args[0], env)], 'bool', { nn: true }); }

// ROUND of a fixed decimal is one (Power BI: DIVIDE(ROUND([Sales Amount], 2), 7) has 4 places,
// decimal-round-max-var-divided); the rest are doubles.
function round(name) {
  return (c, args, env) => {
    // A date is its serial number (Power BI: ROUND(DATE(2020, 1, 1) + TIME(18, 0, 0), 0) is 43832:
    // patterns blind20261207x47737757243-0075, date-math-round).
    const x = serial(c, num(s(c, args[0], env)));
    // The digits rounded to a whole number (ROUND(2.567, 1.9) is to 2 places).
    return ir.fn(name, [x, whole(opt(c, args[1], env, ir.lit(0)))], name === 'round' && x.t === 'decimal' ? 'decimal' : 'double', { strict: true });
  };
}

function convert(c, args, env, ast) {
  const x = s(c, args[0], env);
  const to = args[1]?.k === 'name' ? args[1].name.toUpperCase() : null;
  const map = { INTEGER: 'int', INT64: 'int', DOUBLE: 'double', DECIMAL: 'decimal', CURRENCY: 'decimal', STRING: 'string',
    BOOLEAN: 'bool', DATETIME: 'datetime' };
  if (ast.fn === 'SQL.TRY_CAST') {
    const type = to === 'DATE' ? 'date' : map[to];
    if (!type || args.length !== 2) throw semantic('SQL.TRY_CAST(value, type)');
    return ir.fn('try_cast', [x, ir.lit(type, 'string')], type, { strict: true });
  }
  if (!map[to]) throw semantic('CONVERT(value, INTEGER | DOUBLE | CURRENCY | STRING | BOOLEAN | DATETIME)');
  // Text as a number is read as VALUE reads it: "abc" is DAX's error (IFERROR takes it).
  const v = x.t === 'string' && ir.isNum(map[to]) ? ir.fn('value', [x], 'double', { strict: true }) : x;
  // Text to a whole number: a half to the even one (Power BI: CONVERT("12.5", INTEGER) is 12,
  // "13.5" 14, "-12.5" -12; of a number, 12.5 is 13).
  if (x.t === 'string' && map[to] === 'int') {
    const fl = ir.fn('int', [v], 'int', { strict: true });
    const half = ir.op('eq', ir.op('sub', v, fl), ir.lit(0.5, 'double'));
    return ir.kase([[half, ir.op('add', fl, ir.fn('mod', [fl, ir.lit(2)], 'int', { strict: true }))]], ir.fn('cast', [v, ir.lit('int', 'string')], 'int', { strict: true }), 'int');
  }
  return ir.fn('cast', [v, ir.lit(map[to], 'string')], map[to], { strict: true });
}
const castTo = t => (c, args, env) => ir.fn('cast', [s(c, args[0], env), ir.lit(t, 'string')], t, { strict: true });

// DATE(y, m, d) and TIME(h, m, s): out-of-range parts roll over, as in DAX.
function date(c, args, env) {
  // Its parts rounded to whole numbers (Power BI: DATE(2024, 2.9, 1.9) is 2024-03-02).
  const a = args.map(x => whole(s(c, x, env)));
  // 29 February 1900, the day Excel's serials count and DAX's do not: Power BI's error
  // (adv-fe-data-old-dates-1900-leap).
  if (a.every(x => x.k === 'lit') && a[0].v === 1900 && a[1].v === 2 && a[2].v === 29)
    throw semantic(`An argument of function 'DATE' has the wrong data type or the result is too large or too small.`);
  if (a.every(x => x.k === 'lit' && typeof x.v === 'number') && a[2].v >= 1 && a[0].v <= 9999) {
    const d = new Date(Date.UTC(a[0].v, a[1].v - 1, a[2].v));
    if (a[0].v >= 1 && a[0].v <= 9999) return dateLit(d.toISOString().slice(0, 10));
  }
  return ir.fn('date', a, 'datetime', { strict: true });
}

const UNITS = { DAY: 'day', MONTH: 'month', YEAR: 'year', QUARTER: 'quarter', WEEK: 'week', HOUR: 'hour', MINUTE: 'minute', SECOND: 'second' };
export function unitArg(ast, what) {
  const u = ast?.k === 'name' ? UNITS[ast.name.toUpperCase()] : null;
  if (!u) throw semantic(`${what}: expected DAY, WEEK, MONTH, QUARTER, YEAR, HOUR, MINUTE or SECOND`);
  return u;
}

function dateDiff(c, args, env) {
  return ir.fn('datediff', [s(c, args[0], env), s(c, args[1], env), ir.lit(unitArg(args[2], 'DATEDIFF'), 'string')], 'int', { strict: true });
}
function eomonth(c, args, env) { return ir.fn('eomonth', [s(c, args[0], env), s(c, args[1], env)], 'datetime', { strict: true }); }
// EDATE: a date, its time left out (EDATE(2024-01-15 13:30, 1) is 2024-02-15).
function edate(c, args, env) {
  const v = ir.fn('add_interval', [s(c, args[0], env), s(c, args[1], env), ir.lit('month', 'string')], 'datetime', { strict: true });
  return ir.fn('start_of', [v, ir.lit('day', 'string')], 'datetime', { strict: true });
}
function weekday(c, args, env) { return ir.fn('weekday', [s(c, args[0], env), opt(c, args[1], env, ir.lit(1))], 'int', { strict: true }); }
function weeknum(c, args, env) { return ir.fn('weeknum', [s(c, args[0], env), opt(c, args[1], env, ir.lit(1))], 'int', { strict: true }); }

// FIND and SEARCH read a blank as "": nothing is found in a blank text (the NotFoundValue), and
// a blank to find is found where the search starts.
// Without a NotFoundValue, text not found is DAX's error.
function search(name) {
  return (c, args, env) => {
    const none = args[3] && args[3].k !== 'empty' ? s(c, args[3], env)
      : ir.fn('error', [ir.lit(`The search Text provided to function '${name.toUpperCase()}' could not be found in the given text`, 'string')], 'int');
    return ir.fn(name, [s(c, args[0], env), s(c, args[1], env), opt(c, args[2], env, ir.lit(1)), none], 'int');
  };
}
// Every occurrence of the old text, or only the one an instance number gives (a whole number:
// Power BI's SUBSTITUTE("aaa", "a", "b", 1.5) is "aba").
function substitute(c, args, env) {
  return ir.fn('substitute', args.slice(0, args[3] ? 4 : 3).map((x, i) => (i === 3 ? whole(s(c, x, env)) : s(c, x, env))), 'string', { strict: true });
}
function concatenate(c, args, env) { return ir.op('concat', s(c, args[0], env), s(c, args[1], env)); }
function combineValues(c, args, env) { return ir.fn('combinevalues', args.map(x => s(c, x, env)), 'string', { nn: true }); }

// FORMAT(value, "pattern"[, culture]): the custom and named number and date patterns
// (format.js reads them; the dialect writes them). A blank formats as "", text as itself. A
// pattern or a culture that is not a constant is each of the constants it can be, by CASE.
const REPEATS = 22;
function format(c, args, env) {
  if (args.length < 2) throw semantic('FORMAT needs a value and a format string');
  const x = s(c, args[0], env);
  const p = s(c, args[1], env);
  const l = args[2] && args[2].k !== 'empty' ? s(c, args[2], env) : null;
  const byCulture = (l, fmt) => {
    if (!l) return formatValue(x, fmt, null, c.options.duckdbSemantics, c.writes('FORMAT LOCALE'), c.writes('FORMAT 37 DECIMALS'));
    if (l.k === 'case') return ir.kase(l.w.map(([cond, v]) => [cond, byCulture(v, fmt)]), byCulture(l.e, fmt), 'string');
    if (l.k !== 'lit' || typeof l.v !== 'string') throw unsupported('FORMAT with a nonconstant locale');
    return formatValue(x, fmt, culture(l.v), c.options.duckdbSemantics, c.writes('FORMAT LOCALE'), c.writes('FORMAT 37 DECIMALS'));
  };
  // A pattern built by row of constants and REPT of a constant ("0." & REPT("0", n)): each one it
  // can be, up to REPEATS repeats, the one the row's equals (one past them DAX's error here).
  const candidates = p => {
    if (p.k === 'lit') return p.v === null || typeof p.v === 'string' ? [p.v ?? ''] : null;
    if (p.k === 'op' && p.op === 'concat') {
      const a = candidates(p.a[0]), b = a && candidates(p.a[1]);
      return b && a.length * b.length <= 64 ? a.flatMap(x => b.map(y => x + y)) : null;
    }
    if (p.k === 'fn' && p.name === 'rept' && p.a[0]?.k === 'lit' && typeof p.a[0].v === 'string') return Array.from({ length: REPEATS + 1 }, (_, k) => p.a[0].v.repeat(k));
    return null;
  };
  const byPattern = p => {
    if (p.k === 'case') return ir.kase(p.w.map(([cond, v]) => [cond, byPattern(v)]), byPattern(p.e), 'string');
    const cs = p.k === 'lit' ? null : candidates(p);
    if (cs) {
      return ir.kase([...new Set(cs)].map(v => [ir.op('eq', p, ir.lit(v, 'string')), byCulture(l, v)]),
        ir.fn('error', [ir.lit(`DAX: FORMAT with a pattern of more than ${REPEATS} repeats does not work yet`, 'string')], 'string'), 'string');
    }
    if (p.k !== 'lit' || (p.v !== null && typeof p.v !== 'string')) throw unsupported('FORMAT with an unbounded dynamic format string');
    return byCulture(l, p.v ?? '');
  };
  return byPattern(p);
}
// In a culture other than en-US (cul): its named formats, its separators, its names; written
// as en-US is where they are en-US's, else by the dialect's dax_format_* (DuckDB, T-SQL:
// cultures).
function formatValue(x, fmt, cul, duck, cultures = duck, decimals37 = duck) {
  if (x.t === 'blank') return ir.lit('', 'string');
  // Values of several kinds (IF(c, 1.5, "x")): each branch formatted as its kind.
  if (x.k === 'case' && x.t === 'variant') return ir.kase(x.w.map(([c, v]) => [c, formatValue(v, fmt, cul, duck, cultures, decimals37)]), formatValue(x.e, fmt, cul, duck, cultures, decimals37), 'string');
  if (x.t === 'string' || x.t === 'variant') return ir.fn('coalesce', [x, ir.lit('', 'string')], 'string', { nn: true });
  // "@" alone, the text placeholder: a number's text (Power BI: FORMAT(12, "@") is "12").
  if (fmt === '@' && ir.isNum(x.t)) return ir.fn('coalesce', [ir.fn('cast', [x, ir.lit('string')], 'string', { strict: true }), ir.lit('', 'string')], 'string', { nn: true });
  const date = x.t === 'datetime' || x.t === 'date', kind = formatKind(fmt);
  // A date with a number pattern is its serial number; a number with a date pattern, the date
  // of that serial number (as Visual Basic reads them).
  if (date && kind === 'number') x = ir.fn('date_serial', [x], 'double', { strict: true });
  else if (!date && x.t !== 'bool' && (kind === 'date' || isNamedDate(fmt))) x = ir.fn('serial_date', [x], 'datetime', { strict: true });
  const isDate = x.t === 'datetime' || x.t === 'date', fn = isDate ? 'format_date' : 'format_number';
  if (cul) fmt = culturePattern(fmt, cul);
  const spec = isDate ? dateFormat(fmt) : numberFormat(fmt);
  if (!isDate && !duck && !decimals37 && fracDigits(spec) > 22) throw unsupported('FORMAT with more than 22 decimal places');
  if (cul && isDate && !cul.dates && spec.some(t => ['c', 'ddddd', 'dddddd'].includes(t.t))) throw unsupported(`FORMAT of a General Date in ${cul.name}`);
  // Written as en-US: the same separators and names, no General Date (or General Number) of its own.
  const asUs = !cul || (cul.decimal === '.' && cul.group === ',' && cul.names !== 'intl'
    && (isDate ? !spec.some(t => t.t === 'c' || t.t === 'ddddd' || t.t === 'dddddd') : true));
  if (!asUs && !cultures) throw unsupported(`FORMAT locale ${cul.name}`);
  return ir.fn(asUs ? fn : `dax_${fn}`, [x, ir.lit(JSON.stringify(spec), 'string'), ...(asUs ? [] : [ir.lit(cul.name)])], 'string', { nn: true });
}

// FIXED(number[, decimals[, no_commas]]): the number rounded to that many places (2; fewer
// than none rounds left of the point), with thousands separators unless no_commas, as text.
// A blank is 0. no_commas is a constant here, as FORMAT's pattern is; decimals that are not one
// are each count of places the dialect writes (none or fewer, 1 to the most it takes), by CASE.
function fixed(c, args, env) {
  if (!args.length) throw semantic('FIXED needs a number');
  let x = s(c, args[0], env);
  const k = (a, dflt, what) => {
    const v = opt(c, a, env, ir.lit(dflt));
    if (v.k !== 'lit') throw unsupported(`FIXED with ${what} that is not a constant`);
    return v.v;
  };
  // (Decimals from the row: a CASE of each count, to 22 unless DuckDB's, 37: more made Fabric's
  // expression too large, limits-fixed-by-row.)
  const plainDigits = !!k(args[2], false, 'no_commas'), most = c.writes('FORMAT 37 DECIMALS') ? 37 : 22, mostByRow = c.options.duckdbSemantics ? 37 : 22;
  if (x.t === 'blank') x = ir.lit(0);
  else if (!x.nn) x = ir.fn('coalesce', [x, ir.lit(0)], x.t, { nn: true });
  const places = n => {
    const pattern = `${plainDigits ? '0' : '#,##0'}${n > 0 ? `.${'0'.repeat(n)}` : ''}`;
    return ir.fn('format_number', [n < 0 ? ir.fn('round', [x, ir.lit(n)], 'double', { strict: true }) : x,
      ir.lit(JSON.stringify(numberFormat(pattern)), 'string')], 'string', { nn: true });
  };
  const d = opt(c, args[1], env, ir.lit(2));
  if (d.k === 'lit') {
    const n = Math.trunc(Number(d.v ?? 0));
    if (n > most) throw unsupported(`FIXED with more than ${most} decimal places`);
    return places(n);
  }
  const n = ir.fn('trunc', [ir.fn('coalesce', [d, ir.lit(0)], d.t, { nn: true }), ir.lit(0)], 'double', { strict: true });
  const left = ir.fn('format_number', [ir.fn('round', [x, n], 'double', { strict: true }),
    ir.lit(JSON.stringify(numberFormat(plainDigits ? '0' : '#,##0')), 'string')], 'string', { nn: true });
  const w = [[ir.op('le', n, ir.lit(0)), left]];
  for (let i = 1; i <= mostByRow; i++) w.push([ir.op('eq', n, ir.lit(i)), places(i)]);
  return ir.kase(w, ir.fn('error', [ir.lit(`FIXED with more than ${mostByRow} decimal places does not work yet`, 'string')], 'string'), 'string');
}

// PATH(T[key], T[parent]): the keys from the hierarchy's root down to the row's, joined by
// "|". It is computed as a calculated column is, over all of T's rows (no filter, no
// security), once for the pair of columns (ir.paths), and read on the row by its key. No
// recursion: each row's parents are joined level by level, 64 levels at most (PATH_LEVELS). A
// row whose chain of parents reaches no blank parent within them (deeper, an orphan, a cycle:
// an error in DAX) has none.
function path(c, args, env) {
  if (args.length !== 2) throw semantic('PATH(<id column>, <parent column>)');
  const key = c.modelColumn(args[0], env, 'PATH: a column'), parent = c.modelColumn(args[1], env, 'PATH: a column');
  if (key.table !== parent.table) throw semantic('PATH: the id and parent columns must be of the same table');
  const t = ir.paths(key, parent), row = ir.rowOf(t);
  const mine = ir.filter(t, row, ir.op('eqs', ir.col(row, 0), s(c, args[0], env)));
  return ir.agg('single', mine, row, ir.col(row, 1), 'string');
}

// PATHITEM(path, n[, TEXT | INTEGER]) and PATHITEMREVERSE: the n-th item from the left (the
// right), blank past the path's end; as text, or as a whole number.
function pathItem(name) {
  return (c, args, env) => {
    if (args.length < 2) throw semantic(`${name.toUpperCase()}(<path>, <position>[, <type>])`);
    const x = ir.fn(name, [s(c, args[0], env), s(c, args[1], env)], 'string', { strict: true });
    return pathType(c, args[2], env) === 'int' ? ir.fn('cast', [x, ir.lit('int', 'string')], 'int', { strict: true }) : x;
  };
}
function pathType(c, a, env) {
  if (!a || a.k === 'empty') return 'string';
  let n = a.k === 'name' ? { TEXT: 0, INTEGER: 1 }[a.name.toUpperCase()] : undefined;
  if (n === undefined) { const v = s(c, a, env); n = v.k === 'lit' ? v.v : null; }
  if (n !== 0 && n !== 1) throw semantic('the type of a path item is TEXT (0) or INTEGER (1)');
  return n === 1 ? 'int' : 'string';
}

function blankFn() { return ir.BLANK; }
// A function Substrait (every SQL is written from its plan) has nothing for, of its standard
// functions and expressions: refused, by name.
const noSubstrait = (name, what) => () => { throw unsupported(`${name} (Substrait has no function or expression of ${what})`); };
// A function Substrait has nothing for that DuckDB has (GCD, RAND, the character of a code): on
// DuckDB, its own function, of the namespaced DuckDB scalars (dax_*); elsewhere refused, by name.
const duckOr = (name, what, build) => (c, args, env) => (c.writes(name) ? build(c, args, env) : noSubstrait(name, what)());
const rangeError = name => `An argument of function '${name}' has the wrong data type or the result is too large or too small`;
// UNICHAR of a number rounded to a whole one (UNICHAR(65.9) is "B"); a code outside 1 to 0x10FFFF
// is DAX's error, and so is a number below 1 before it is rounded (Power BI: UNICHAR(0.6) raises).
// Of a constant, the character, written as text.
function unicharOf(c, args, env) {
  const raw = args[0] && s(c, args[0], env), x = raw && whole(raw);
  if (x?.k === 'lit' && typeof x.v === 'number' && raw.k === 'lit' && typeof raw.v === 'number') {
    if (raw.v >= 1 && x.v <= 0x10ffff) return ir.lit(String.fromCodePoint(x.v), 'string');
    return ir.fn('error', [ir.lit(rangeError('UNICHAR'), 'string')], 'string');
  }
  if (!c.writes('UNICHAR')) return noSubstrait('UNICHAR', 'the character of a code')();
  const bad = ir.op('or', ir.op('lt', raw, ir.lit(1)), ir.op('gt', x, ir.lit(0x10ffff)));
  return guard('UNICHAR', bad, ir.fn('dax_unichar', [x], 'string', { strict: true }));
}
// GCD and LCM of numbers rounded to whole ones (Power BI: GCD(24.9, 36) is 1), a blank 0; a
// negative one is DAX's error.
const gcdLcm = name => (c, args, env) => {
  if (args.length < 1) throw semantic(`${name} needs at least 1 argument(s)`);
  const a = args.map(x => whole(ir.fn('coalesce', [s(c, x, env), ir.lit(0)], 'double', { nn: true })));
  const bad = a.map(x => ir.op('lt', x, ir.lit(0))).reduce((p, q) => ir.op('or', p, q));
  const v = a.slice(1).reduce((p, q) => ir.fn(`dax_${name.toLowerCase()}`, [p, q], 'int', { nn: true }), a[0]);
  return guard(name, bad, v);
};
// RANDBETWEEN(bottom, top): a whole number from bottom to top, the bottom rounded up and the top
// down; none between them (1.2 to 1.8, 5 to 1) is DAX's error, which IFERROR does not catch
// (Power BI's: adv-ty-randbetween-fraction).
function randBetween(c, args, env) {
  if (args.length < 2) throw semantic('RANDBETWEEN needs 2 argument(s)');
  const lo = ir.fn('ceiling', [s(c, args[0], env)], 'double', { strict: true }), hi = ir.fn('floor', [s(c, args[1], env)], 'double', { strict: true });
  const none = { ...ir.fn('error', [ir.lit("An argument of function 'RANDBETWEEN' has the wrong data type or the result is too large or too small", 'string')], 'int'), escapes: true };
  return ir.kase([[ir.op('gt', lo, hi), none]], ir.fn('dax_randbetween', [lo, hi], 'int', { strict: true }), 'int');
}
function error(c, args, env) { return ir.fn('error', [s(c, args[0], env)], 'blank'); }
// A value DAX's function has no result for (a square root of a negative number, a logarithm
// of 0): its error, where SQL would give NaN or infinity.
function guard(name, bad, v) {
  return ir.kase([[bad, ir.fn('error', [ir.lit(`An argument of function '${name}' has the wrong data type or the result is too large or too small`, 'string')], v.t)]], v, v.t);
}
const domain = (name, bad) => (c, args, env) => {
  const x = num(s(c, args[0], env));
  return guard(name.toUpperCase(), bad(x), ir.fn(name, [x], 'double', { strict: true }));
};
// MOD and QUOTIENT by 0: DAX's error.
const byZero = (name, t) => (c, args, env) => {
  if (args.length < 2) throw semantic(`${name.toUpperCase()} needs 2 argument(s)`);
  const a = [num(s(c, args[0], env)), num(s(c, args[1], env))];
  const v = guard(name.toUpperCase(), ir.op('eq', a[1], ir.lit(0)), ir.fn(name, a, t(a), { strict: true }));
  // MOD of a quotient of 1.1259E12 or more, whatever the dividend: DAX's error (Power BI:
  // MOD(1125899999999, 1), MOD(5E12, 7) and MOD(9E12, 1000) answer, MOD(1.1259E12, 1),
  // MOD(8E12, 7) and MOD(1E12, 0.1) raise).
  if (name !== 'mod') return v;
  const quotient = ir.fn('abs', [ir.op('div', ir.fn('cast', [a[0], ir.lit('double', 'string')], 'double', { strict: true }), a[1])], 'double', { strict: true });
  return guard('MOD', ir.op('and', ir.op('ne', a[1], ir.lit(0)), ir.op('ge', quotient, ir.lit(1.1259e12, 'double'))), v);
};
// POWER of 0 to 0 or less, and of a negative number to a fraction: DAX's error (POWER(0, 0) raises).
function power(c, args, env) {
  if (args.length < 2) throw semantic('POWER needs 2 argument(s)');
  const x = s(c, args[0], env), y = s(c, args[1], env);
  const bad = ir.op('or', ir.op('and', ir.op('eq', x, ir.lit(0)), ir.op('le', y, ir.lit(0))),
    ir.op('and', ir.op('lt', x, ir.lit(0)), ir.op('ne', y, ir.fn('trunc', [y, ir.lit(0)], 'double', { strict: true }))));
  return guard('POWER', bad, ir.fn('power', [x, y], 'double', { strict: true }));
}
// ISAFTER(a1, b1, order, a2, b2[, order]): whether the a's come after the b's in that order, the
// first pair that differs deciding; ISONORAFTER the same, or every pair equal. A blank is 0
// there, just before it (ISAFTER(0, BLANK()) is TRUE, ISAFTER(-1, BLANK()) FALSE). The arguments
// are read in threes, the last order alone left out: a third that is no order (ASC, DESC, 1, 0,
// TRUE, FALSE) is Power BI's error, whatever follows it (edges audit-isafter-*, -isonorafter-*).
const isAfter = (name, same) => (c, args, env) => {
  const w = [], blank = v => ir.fn('isblank', [v], 'bool', { nn: true });
  if (!args.length) throw semantic(`${name} takes pairs of values`);
  for (let i = 0; i < args.length; i += 3) {
    if (!args[i + 1]) throw semantic(`${name} takes pairs of values`);
    const order = args[i + 2];
    const given = order && (order.k === 'bool' || (order.k === 'call' && ['TRUE', 'FALSE'].includes(order.fn) && !order.args.length) || (order.k === 'num' && [0, 1].includes(Number(order.v))) || (order.k === 'name' && ['ASC', 'DESC'].includes(order.name.toUpperCase())));
    if (order && !given) throw semantic(`Unexpected value for ORDER argument in ${name} function. Use 0/FALSE/DESC for descending order or 1/TRUE/ASC for ascending order`);
    const desc = !!order && (order.k === 'bool' ? !order.v : order.k === 'call' ? order.fn === 'FALSE' : order.k === 'num' ? Number(order.v) === 0 : order.name.toUpperCase() === 'DESC');
    const a = s(c, args[i], env), b = s(c, args[i + 1], env), [x, y] = desc ? [b, a] : [a, b];
    const after = ir.op('or', ir.op('gt', x, y), ir.op('and', ir.op('eq', x, y), ir.op('and', ir.op('not', blank(x)), blank(y))));
    const equal = ir.op('and', ir.op('eq', a, b), ir.op('eq', blank(a), blank(b)));
    w.push([after, ir.TRUE], [ir.op('not', equal), ir.FALSE]);
  }
  return ir.kase(w, same, 'bool');
};
// IFERROR and ISERROR: the value and its errors split where it is lowered (passes/standard.js).
function ifError(c, args, env) {
  const x = s(c, args[0], env), alt = s(c, args[1], env);
  // An ERROR() has no type of its own: the alternative's.
  if (x.k === 'fn' && x.name === 'error') return alt;
  return ir.fn('iferror', [x, alt], x.t === alt.t || alt.t === 'blank' ? x.t : x.t === 'blank' ? alt.t : ir.unify([x.t, alt.t]));
}
function isError(c, args, env) { return ir.fn('iserror', [s(c, args[0], env)], 'bool', { nn: true }); }
function isType(test) { return (c, args, env) => ir.lit(test(s(c, args[0], env).t)); }
// HASH(value, ...): a whole number the same for the same values in the same order; text
// compared as DAX compares it (case and trailing spaces ignored), each value's type part of it
// (HASH(1) is not HASH("1") nor HASH(TRUE())). Written by the dialect (dax_hash).
function hash(c, args, env) {
  if (!args.length) throw semantic('HASH needs a value');
  if (!c.writes('HASH')) throw unsupported('function HASH');
  return ir.fn('dax_hash', args.map(a => s(c, a, env)), 'int', { nn: true });
}
// USEROBJECTID(): the caller's object id (Entra ID), as the host gives it (options.userObjectId).
function userObjectId(c) {
  const u = c.options.userObjectId;
  if (u == null) throw unsupported('USEROBJECTID without options.userObjectId');
  return ir.lit(String(u), 'string');
}
function user(c) {
  const u = c.options.user;
  if (u == null) throw unsupported('USERNAME / USERPRINCIPALNAME without options.user');
  return ir.lit(String(u), 'string');
}

// CUSTOMDATA(): the connection's custom data, blank where it sets none (Power BI's, as dax-sql
// sets none: adv-fn-customdata).
function customData(c, args) {
  if (args.length) throw semantic('CUSTOMDATA takes no argument');
  return ir.lit(null, 'string');
}

export const scalar = {
  CUSTOMDATA: customData,
  IF: iff, 'IF.EAGER': iff, SWITCH: switchFn, AND: logical('and'), OR: logical('or'),
  NOT: (c, args, env) => ir.op('not', s(c, args[0], env)),
  TRUE: () => ir.TRUE, FALSE: () => ir.FALSE, BLANK: blankFn,
  COALESCE: coalesce, DIVIDE: divide, ISBLANK: isBlank, ERROR: error, IFERROR: ifError, ISERROR: isError,
  ISNUMBER: isType(t => ir.isNum(t) || t === 'datetime'), ISTEXT: isType(t => t === 'string'), ISNONTEXT: isType(t => t !== 'string'),
  ISLOGICAL: isType(t => t === 'bool'), ISBOOLEAN: isType(t => t === 'bool'), ISSTRING: isType(t => t === 'string'),
  ISDATETIME: isType(t => t === 'datetime' || t === 'date'), ISINT64: isType(t => t === 'int'), ISINTEGER: isType(t => t === 'int'),
  ISDOUBLE: isType(t => t === 'double'), ISDECIMAL: isType(t => t === 'decimal'), ISCURRENCY: isType(t => t === 'decimal'),
  ISNUMERIC: isType(t => ir.isNum(t)), ISEVEN: plain('iseven', 'bool', { strict: false, nn: true }), ISODD: plain('isodd', 'bool', { strict: false, nn: true }),
  USERNAME: user, USERPRINCIPALNAME: user, USEROBJECTID: userObjectId,
  // The culture of the session: the one FORMAT writes in when it is given none (en-US here).
  USERCULTURE: () => ir.lit('en-US', 'string'),
  HASH: hash,
  // math
  ABS: (c, args, env) => { const x = plain('abs', first, { numeric: true })(c, args, env); return x.k === 'fn' ? ir.keepKinds(x, x.a[0]) : x; }, SIGN: plain('sign', 'int', { dates: true }), SQRT: domain('sqrt', x => ir.op('lt', x, ir.lit(0))),
  EXP: (c, args, env) => ir.fn('exp', [ir.fn('coalesce', [s(c, args[0], env), ir.lit(0)], 'double', { nn: true })], 'double', { nn: true }),
  LN: domain('ln', x => ir.op('le', x, ir.lit(0))),
  LOG: (c, args, env) => {
    const x = s(c, args[0], env), b = opt(c, args[1], env, ir.lit(10));
    return guard('LOG', ir.op('or', ir.op('le', x, ir.lit(0)), ir.op('or', ir.op('le', b, ir.lit(0)), ir.op('eq', b, ir.lit(1)))), ir.fn('log', [x, b], 'double', { strict: true }));
  },
  LOG10: domain('log10', x => ir.op('le', x, ir.lit(0))), POWER: power, MOD: byZero('mod', both), ISAFTER: isAfter('ISAFTER', ir.FALSE), ISONORAFTER: isAfter('ISONORAFTER', ir.TRUE),
  QUOTIENT: byZero('quotient', () => 'int'), ROUND: round('round'), ROUNDUP: round('roundup'), ROUNDDOWN: round('rounddown'),
  INT: plain('int', 'int', { numeric: true }), TRUNC: round('trunc'), CEILING: plain('ceiling', 'double', { dates: true }), FLOOR: plain('floor', 'double', { dates: true }),
  // ISO.CEILING: to the multiple's size, whatever its sign.
  'ISO.CEILING': (c, args, env) => ir.fn('ceiling', [s(c, args[0], env), ...(args[1] && args[1].k !== 'empty' ? [ir.fn('abs', [s(c, args[1], env)], 'double', { strict: true })] : [])], 'double', { strict: true }), MROUND: plain('mround', 'double', { dates: true }), PI: () => ir.lit(Math.PI, 'double'),
  RAND: duckOr('RAND', 'a random number', () => ir.fn('dax_rand', [], 'double', { nn: true })),
  RANDBETWEEN: duckOr('RANDBETWEEN', 'a random number', randBetween),
  GCD: duckOr('GCD', 'a greatest common divisor', gcdLcm('GCD')), LCM: duckOr('LCM', 'a least common multiple', gcdLcm('LCM')), FACT: plain('fact', 'double'), EVEN: plain('even', 'int', { dates: true }), ODD: plain('odd', 'int', { dates: true }),
  CONVERT: convert, CURRENCY: castTo('decimal'), VALUE: plain('value', 'double'), FIXED: fixed,
  // text
  CONCATENATE: concatenate, COMBINEVALUES: combineValues, LEFT: plain('left', 'string', { counts: [1] }), RIGHT: plain('right', 'string', { counts: [1] }),
  MID: plain('mid', 'string', { arity: 3, counts: [1, 2] }), LEN: plain('len', 'int'), UPPER: plain('upper', 'string'), LOWER: plain('lower', 'string'),
  // TRIM from SQL (`ends`): the ends only, as SQL's.
  TRIM: plain('trim', 'string'), SUBSTITUTE: substitute, REPLACE: plain('replace', 'string', { arity: 4, counts: [1, 2] }),
  SEARCH: search('search'), FIND: search('find'), REPT: plain('rept', 'string'),
  EXACT: plain('exact', 'bool', { strict: false, nn: true }), UNICHAR: unicharOf, UNICODE: plain('unicode', 'int'),
  CONTAINSSTRING: plain('containsstring', 'bool', { strict: false, nn: true }),
  CONTAINSSTRINGEXACT: plain('containsstringexact', 'bool', { strict: false, nn: true }), FORMAT: format,
  // parent-child hierarchies
  PATH: path, PATHITEM: pathItem('pathitem'), PATHITEMREVERSE: pathItem('pathitemreverse'),
  PATHLENGTH: plain('pathlength', 'int', { arity: 1 }),
  PATHCONTAINS: plain('pathcontains', 'bool', { arity: 2, strict: false, nn: true }),
  // dates
  DATE: date, TIME: plain('time', 'datetime'), YEAR: plain('year', 'int'), MONTH: plain('month', 'int'), DAY: plain('day', 'int'),
  HOUR: plain('hour', 'int'), MINUTE: plain('minute', 'int'), SECOND: plain('second', 'int'), QUARTER: plain('quarter', 'int'),
  WEEKDAY: weekday, WEEKNUM: weeknum, EOMONTH: eomonth, EDATE: edate, DATEDIFF: dateDiff,
  TODAY: () => ir.fn('today', [], 'datetime', { nn: true }), NOW: () => ir.fn('now', [], 'datetime', { nn: true }),
  UTCTODAY: () => ir.fn('utctoday', [], 'datetime', { nn: true }), UTCNOW: () => ir.fn('utcnow', [], 'datetime', { nn: true }),
  // DATEVALUE: the date alone, a time in the text left out (DATEVALUE("2024-03-05 13:45") is 2024-03-05).
  DATEVALUE: (c, args, env) => ir.fn('start_of', [castTo('datetime')(c, args, env), ir.lit('day', 'string')], 'datetime', { strict: true }), TIMEVALUE: unsupportedFn('TIMEVALUE'),
};

// Standard Substrait primitives for SQL / Ossie expressions that have no Power BI DAX
// built-in (kept outside SCALAR so INFO.FUNCTIONS() remains Power BI's own).
export const sqlScalar = {
  'SQL.TRY_CAST': convert,
  'SQL.TRIM': plain('sql_trim', 'string', { arity: 1 }),
  'SQL.LTRIM': plain('ltrim', 'string', { arity: 1 }),
  'SQL.RTRIM': plain('rtrim', 'string', { arity: 1 }),
  'SQL.LIKE': plain('like', 'bool', { arity: 2 }),
  'SQL.REGEXP_LIKE': plain('regexp_like', 'bool', { arity: 2 }),
  'SQL.REGEXP_EXTRACT': plain('regexp_extract', 'string', { arity: 2 }),
  'SQL.REGEXP_REPLACE': plain('regexp_replace', 'string', { arity: 3 }),
  'SQL.REGEXP_COUNT': plain('regexp_count', 'int', { arity: 2 }),
};

function unsupportedFn(name) { return () => { throw unsupported(name); }; }

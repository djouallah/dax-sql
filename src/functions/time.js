// Time intelligence. Each function is a table of dates of a date column (with its lineage,
// so as a CALCULATE filter it filters that column, and with it the date table), worked out
// from the dates the filter context leaves visible.
import * as ir from '../ir.js';
import { Ctx } from '../context.js';
import { semantic, unsupported } from '../errors.js';
import { unitArg } from './scalar.js';
import * as K from './calendar.js';
import { isDateKey } from '../model.js';

// A function that takes a calendar in place of its dates (argument `i`) does what calendar.js
// says with one; `classic` with a date column (null: only a calendar, the week functions).
function cal(classic, calendar, i = 0) {
  return (c, args, env, ast) => {
    const k = K.calendarArg(c, args[i], env);
    if (k) return calendar(c, k, args, env, ast);
    if (!classic) throw semantic(`${ast.fn} needs a calendar (calendar-based time intelligence)`);
    return classic(c, args, env, ast);
  };
}

// The dates argument: a date column or a table of dates. A column is
// CALCULATETABLE(DISTINCT(column)), as DAX reads it: in a row context, the context
// transition applies (PREVIOUSMONTH in a calculated column of the date table).
function datesOf(c, ast, env, what) {
  if (ast?.k === 'col') {
    const col = c.modelColumn(ast, env, `${what} needs a date column`);
    return { col, visible: ir.values(col.table, c.transition(env), [col], (t, x) => c.scan(t, x)) };
  }
  const t = c.table(ast, env);
  if (t.cols.length !== 1 || !t.cols[0].lineage) throw semantic(`${what} needs a date column`);
  return { col: t.cols[0].lineage, visible: t };
}
const first = v => { const r = ir.rowOf(v, 'table'); return ir.agg('min', v, r, ir.col(r, 0), 'datetime'); };
const last = v => { const r = ir.rowOf(v, 'table'); return ir.agg('max', v, r, ir.col(r, 0), 'datetime'); };
const shift = (d, n, unit) => ir.fn('add_interval', [d, typeof n === 'number' ? ir.lit(n) : n, ir.lit(unit, 'string')], 'datetime', { strict: true });
const startOf = (d, unit) => ir.fn('start_of', [d, ir.lit(unit, 'string')], 'datetime', { strict: true });
const endOf = (d, unit) => ir.fn('end_of', [d, ir.lit(unit, 'string')], 'datetime', { strict: true });
const and = (...a) => a.reduce((x, y) => ir.op('and', x, y));

function allDates(c, col, env) {
  const all = ir.values(col.table, new Ctx([], env.ctx.mods), [col], (t, x) => c.scan(t, x));
  if (c.options.semantics !== 'import') return all;
  // Classic time intelligence checks the column's whole range, even when the
  // current selection excludes year 9999. Ordinary reads of that year work.
  const invalid = ir.op('ge', last(all), ir.dateLit('9999-01-01'));
  const error = ir.fn('error', [ir.lit('An invalid numeric representation of a date value was encountered.')], 'bool');
  return ir.filter(all, ir.rowOf(all, 'table'), ir.kase([[invalid, error]], ir.TRUE, 'bool'));
}

// The column's dates, whatever is filtered, for which `pred(date)` holds.
function dates(c, col, env, pred) {
  const all = allDates(c, col, env), row = ir.rowOf(all, 'table');
  return ir.filter(all, row, pred(ir.col(row, 0)));
}
const between = (v, lo, hi) => and(ir.op('ge', v, lo), ir.op('le', v, hi));

// A fiscal year that ends on `yearEnd` ("6/30"): the months it is shifted by, when it ends at a
// month's end; else its last month and day ({ month, day }), the year starting the day after
// that day (Power BI: with "2/28", 29 February 2024 starts a year).
const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
function fiscalShift(ast) {
  if (!ast || ast.k === 'empty') return 0;
  if (ast.k !== 'str') throw semantic('Only constant date value is allowed as a year end date argument');
  // "6/30", "6-30", "June 30", "Jun 30", or with a year (whose year is ignored): "2023-06-30", "6/30/2023".
  const v = ast.v.trim();
  const md = /^(\d{1,2})[/-](\d{1,2})(?:[/-]\d{2,4})?$/.exec(v), ymd = /^\d{4}-(\d{1,2})-(\d{1,2})$/.exec(v);
  const named = /^([A-Za-z]+)\.? +(\d{1,2})(?:,? *\d{4})?$/.exec(v);
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const month = md ? Number(md[1]) : ymd ? Number(ymd[1]) : named ? MONTHS.indexOf(named[1].slice(0, 3).toLowerCase()) + 1 : 0;
  if (!(month >= 1 && month <= 12)) throw unsupported(`year-end "${ast.v}" (a month and day: "6/30", "June 30")`);
  const day = Number((md ?? ymd ?? named)[2]);
  // "m/d" of a day the month lacks this year is a month and a year ("2/29" in 2026: February
  // 2029), its first day the year's end (Power BI: adv-ty-fiscal-year-end-mid-month).
  const y = new Date().getFullYear(), days = month === 2 && !(y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0)) ? 28 : MONTH_DAYS[month - 1];
  if (md && !md[0].match(/[/-]\d+[/-]/) && day > days) return { month, day: 1 };
  if (day >= 1 && day < MONTH_DAYS[month - 1]) return { month, day };
  return month % 12;
}
// The year-end day in the year of `d`, for a year that ends within a month.
const yearEndIn = (d, end) => shift(shift(startOf(d, 'year'), end.month - 1, 'month'), end.day - 1, 'day');
function startOfYear(d, months) {
  if (typeof months === 'object') {
    const e = yearEndIn(d, months);
    return ir.kase([[ir.op('gt', startOf(d, 'day'), e), shift(e, 1, 'day')]], shift(shift(e, -1, 'year'), 1, 'day'), 'datetime');
  }
  return months ? shift(startOf(shift(d, -months, 'month'), 'year'), months, 'month') : startOf(d, 'year');
}
function endOfYear(d, months) {
  if (typeof months === 'object') {
    const e = yearEndIn(d, months);
    return ir.kase([[ir.op('le', startOf(d, 'day'), e), e]], shift(e, 1, 'year'), 'datetime');
  }
  return months ? shift(shift(startOfYear(d, months), 12, 'month'), -1, 'day') : endOf(d, 'year');
}
// The first (last) day of the period of `d`; a year ends on the year-end argument.
const periodStart = (d, unit, months) => unit === 'year' ? startOfYear(d, months) : startOf(d, unit);
const periodEnd = (d, unit, months) => unit === 'year' ? endOfYear(d, months) : endOf(d, unit);
// The months a function on a year shifts by, from its year-end argument; none for the others.
const yearEndOf = (unit, ast) => unit === 'year' ? fiscalShift(ast) : 0;

function toDate(unit) {
  return (c, args, env, ast) => {
    const { col, visible } = datesOf(c, args[0], env, ast.fn);
    const end = last(visible);
    const start = periodStart(end, unit, yearEndOf(unit, args[1]));
    const out = dates(c, col, env, v => between(v, start, end));
    // Its last date read in a SUMMARIZE cluster: FIRST/LASTNONBLANK's search, which takes the
    // cluster's dates away, reads it again without them (functions/table.js nonBlank; Power
    // BI: TOTALYTD of the last date with inventory, by country in a cluster whose last sale is
    // December 30, is December 31: patterns context-summarize-cluster-lastnonblank-dates).
    if (!env.ctx.filters.some(f => f.group)) return out;
    return { ...out, reanchor: ctx => toDate(unit)(c, args, { ...env, ctx }, ast) };
  };
}

function datesBetween(c, args, env) {
  const { col } = datesOf(c, args[0], env, 'DATESBETWEEN');
  // The bounds' dates (2024-01-01 12:00 takes in 2024-01-01).
  const lo = startOf(c.scalar(args[1], env), 'day'), hi = startOf(c.scalar(args[2], env), 'day');
  const blank = x => ir.fn('isblank', [x], 'bool', { nn: true });
  return dates(c, col, env, v => and(ir.op('or', blank(lo), ir.op('ge', v, lo)), ir.op('or', blank(hi), ir.op('le', v, hi))));
}

// DATESINPERIOD: the dates from the start date to the one `n` units away (that one left out).
// By months, quarters or years, a start on the last day of a month moves to the end of the
// moved month, as DATEADD does: from April 30, three months back is January 31, not 30.
function datesInPeriod(c, args, env) {
  const { col } = datesOf(c, args[0], env, 'DATESINPERIOD');
  const n = c.scalar(args[2], env), unit = unitArg(args[3], 'DATESINPERIOD');
  // A start before the column's first date starts there; one past its last date gives no dates
  // (Power BI: from 2022-12-15, a month on is the 31 days of January 2023, the date table's
  // first month; from 2025-01-15, a month back is none).
  const all = ir.values(col.table, new Ctx([], env.ctx.mods), [col], (t, x) => c.scan(t, x));
  const bound = f => { const r = ir.rowOf(all, 'table'); return ir.agg(f, all, r, ir.col(r, 0), 'datetime'); };
  const lo = bound('min'), hi = bound('max');
  const given = c.scalar(args[1], env);
  // Over a date column no date table has as its key (a fact's dates), a start the column lacks
  // gives no dates (Power BI: from 2023-03-01, between two order dates, a month either way is
  // none: adv-ty-datesinperiod-fact-column-gap).
  const lacks = isDateKey(c.model, col) ? [] : [[ir.op('not', { k: 'insub', e: [given], src: all, t: 'bool', nn: true }), ir.lit(null, 'datetime')]];
  const start = ir.kase([[ir.op('gt', given, hi), ir.lit(null, 'datetime')], [ir.op('lt', given, lo), lo], ...lacks], given, 'datetime');
  let end = shift(start, n, unit);
  if (unit === 'month' || unit === 'quarter' || unit === 'year') end = ir.kase([[ir.op('eq', start, endOf(start, 'month')), endOf(end, 'month')]], end, 'datetime');
  const back = v => and(ir.op('gt', v, end), ir.op('le', v, start)), fwd = v => and(ir.op('ge', v, start), ir.op('lt', v, end));
  if (n.k === 'lit') return dates(c, col, env, n.v < 0 ? back : fwd);
  return dates(c, col, env, v => ir.kase([[ir.op('lt', n, ir.lit(0)), back(v)]], fwd(v), 'bool'));
}

// DATEADD: each visible date moved. By months, quarters or years, the last day of a month whose
// day before (or after) is visible too moves to the end of the moved month: all of February 2021 back a year
// is all of February 2020, leap day included, but February 28 2021 alone is February 28 2020 alone
// (Power BI's answers; the same for April 30 alone back a month, which is March 30).
function dateAdd(c, args, env, ast) {
  const { col, visible } = datesOf(c, args[0], env, ast.fn);
  const n = ast.fn === 'SAMEPERIODLASTYEAR' ? ir.lit(-1) : c.scalar(args[1], env);
  const unit = ast.fn === 'SAMEPERIODLASTYEAR' ? 'year' : unitArg(args[2], 'DATEADD');
  // A date column that is not a marked date table's (whose dates Power BI knows have no gaps):
  // a contiguous selection is moved as a range (gappedAdd); another is moved date by date where
  // the column has no gaps, else Power BI's error.
  const marked = col.table.dataCategory === 'Time' && isDateKey(c.model, col);
  const ranged = marked ? null : gappedAdd(c, col, visible, n, unit, env, ast.fn);
  if (ranged && !isDateKey(c.model, col)) return ranged.table;
  // Built from the visible dates (a few for each group), not by testing every date of the
  // column against them (for each group, every date: SQL that grows with the date table).
  const all = allDates(c, col, env);
  const out = [];
  // Each visible date moved, where the column has it.
  const vrow = ir.rowOf(visible, 'table');
  const moved = ir.project(visible, vrow, [{ name: col.name, expr: shift(ir.col(vrow, 0), n, unit), lineage: col, t: 'datetime' }]);
  const mrow = ir.rowOf(moved, 'table');
  out.push(ir.filter(moved, mrow, { k: 'insub', e: [ir.col(mrow, 0)], src: all, t: 'bool', nn: true }));
  if (unit === 'month' || unit === 'quarter' || unit === 'year') {
    // The rest of the moved month after the moved end of a month whose day before is visible:
    // for each such end, its moved date's next days to the end of that month, where the column
    // has them. Three at most (a month is 28 to 31 days): each a date of its own, not a range
    // over the column's dates (a join on a range, which an engine without a range join, Polars,
    // computes as every date against every end: tpcds fuzz3-0038, 2 to 3 s each at SF1).
    // Or whose next day is: a range across the month's end moves as a range, and the days between
    // its moved end and its next day's moved (the first of the month after the moved one) are the
    // same rest of the moved month (Power BI, probe tpcds check-dateadd-month-end-gaps: February 28
    // and March 1 2025 a year back hold February 29 2024, February 26 and 28 do not; TPC-DS SF1
    // fuzz3-0149). One test: the day before is a visible date or two days before one.
    const erow = ir.rowOf(visible, 'table'), e = ir.col(erow, 0);
    const brow = ir.rowOf(visible, 'table');
    const twoBefore = ir.project(visible, brow, [{ name: col.name, expr: shift(ir.col(brow, 0), -2, 'day'), lineage: col, t: 'datetime' }]);
    const near = { k: 'union', srcs: [visible, twoBefore], cols: [{ name: col.name, lineage: col, t: 'datetime' }], base: null };
    // (The day before a month's last day, never blank where the test holds: a plain IN, not a
    // blank-safe match against the union, which DuckDB runs as a correlated EXISTS per date:
    // TPC-DS SF1 fuzz3-0112 3 s to 10 s.)
    const ends = ir.filter(visible, erow, and(ir.op('eq', e, endOf(e, 'month')), { k: 'insub', e: [{ ...shift(e, -1, 'day'), nn: true }], src: near, t: 'bool', nn: true }));
    // The 1 to 3 days after: the ends by the rows 1, 2, 3, one relation (three, one per day, wrote
    // the visible dates out three times more: edges blind20261206x47654918857-0052's SQL 173 KB to
    // 290 KB, twice its time).
    const ks = { k: 'rows', rows: [1, 2, 3].map(k => [ir.lit(k, 'int')]), cols: [{ name: 'k', lineage: null, t: 'int' }], base: null };
    const byK = { k: 'cross', srcs: [ends, ks], cols: [...ends.cols, ...ks.cols], base: null };
    const lrow = ir.rowOf(byK, 'table'), to = shift(ir.col(lrow, 0), n, unit), next = shift(to, ir.col(lrow, ends.cols.length), 'day');
    const day = ir.project(byK, lrow, [{ name: col.name, expr: next, lineage: col, t: 'datetime' }, { name: 'end', expr: endOf(to, 'month'), lineage: null, t: 'datetime' }]);
    const drow = ir.rowOf(day, 'table'), dv = ir.col(drow, 0);
    const kept = ir.filter(day, drow, and(ir.op('le', dv, ir.col(drow, 1)), { k: 'insub', e: [dv], src: all, t: 'bool', nn: true }));
    const krow = ir.rowOf(kept, 'table');
    out.push(ir.project(kept, krow, [{ name: col.name, expr: ir.col(krow, 0), lineage: col, t: 'datetime' }]));
  }
  const cols = [{ name: col.name, lineage: col, t: 'datetime' }];
  let moved1 = out.length === 1 ? out[0] : { k: 'union', srcs: out, cols, base: null };
  if (ranged) {
    const r = ir.rowOf(moved1, 'table');
    moved1 = { k: 'union', srcs: [ranged.table, ir.filter(moved1, r, ir.op('not', ranged.contiguous))], cols, base: null };
  }
  return ir.distinct(moved1);
}

// DATEADD over a date column that is no date table's key (a fact's dates: gaps, repeats): the
// visible dates must be all of the column's between the first and the last, else Power BI's
// error; that range moved (see below), and the column's dates in it (Power BI: a fact's order dates of 2023 a month on are those of February 2023 to January
// 2024: adv-ty-dateadd-fact-column, adv-ty-sply-fact-column, adv-ty-dateadd-fact-column-two-months).
// Whether date d is the first (f 'min') or last ('max') of its month among the column's dates.
function edgeOf(all, d, f) {
  const r = ir.rowOf(all, 'table');
  const month = ir.filter(all, r, ir.op('eq', startOf(ir.col(r, 0), 'month'), startOf(d, 'month')));
  const mr = ir.rowOf(month, 'table');
  return ir.op('eq', d, ir.agg(f, month, mr, ir.col(mr, 0), 'datetime'));
}
function gappedAdd(c, col, visible, n, unit, env, fn) {
  const lo = first(visible), hi = last(visible);
  const all = ir.values(col.table, new Ctx([], env.ctx.mods), [col], (t, x) => c.scan(t, x));
  const arow = ir.rowOf(all, 'table');
  const count = v => { const r = ir.rowOf(v, 'table'); return ir.agg('count0', v, r, ir.col(r, 0), 'int'); };
  const contiguous = ir.op('eq', count(ir.filter(all, arow, between(ir.col(arow, 0), lo, hi))), count(visible));
  // By months: where there are two dates or more, a first date that is its month's first in the
  // column moves to the moved month's first day, a last date that is its month's last to the
  // moved month's last; one date alone moves alone (Power BI: 2023-12-30 alone a month on is
  // none, the column having 2024-01-10 but not 2024-01-30).
  const months = unit === 'month' || unit === 'quarter' || unit === 'year';
  const many = ir.op('gt', count(visible), ir.lit(1));
  const from = months ? ir.kase([[and(many, edgeOf(all, lo, 'min')), startOf(shift(lo, n, unit), 'month')]], shift(lo, n, unit), 'datetime') : shift(lo, n, unit);
  const to = months ? ir.kase([[and(many, edgeOf(all, hi, 'max')), endOf(shift(hi, n, unit), 'month')]], shift(hi, n, unit), 'datetime') : shift(hi, n, unit);
  const error = ir.fn('error', [ir.lit(`Function '${fn}' expects a contiguous selection when the date column is not unique, has gaps or it contains time portion.`, 'string')], 'bool');
  // Gaps: fewer dates than days from the first to the last.
  const serial = d => ir.fn('date_serial', [d], 'double', { strict: true });
  const span = ir.op('add', ir.op('sub', serial(last(all)), serial(first(all))), ir.lit(1));
  const gaps = ir.op('lt', count(all), span);
  const table = dates(c, col, env, v => ir.kase([[contiguous, between(v, from, to)], [gaps, error]], ir.lit(false), 'bool'));
  return { table, contiguous };
}

function parallelPeriod(c, args, env) {
  const { col, visible } = datesOf(c, args[0], env, 'PARALLELPERIOD');
  const n = c.scalar(args[1], env), unit = unitArg(args[2], 'PARALLELPERIOD');
  return dates(c, col, env, v => between(v, startOf(shift(first(visible), n, unit), unit), endOf(shift(last(visible), n, unit), unit)));
}

// PREVIOUSMONTH and its kind: the whole period before the one of the first visible date;
// NEXTMONTH and its kind, after the one of the last (as Microsoft's reference says).
// PREVIOUSYEAR and NEXTYEAR take a year end: the fiscal year before (after).
function period(unit, n, from) {
  return (c, args, env, ast) => {
    const { col, visible } = datesOf(c, args[0], env, ast.fn);
    const at = shift(from === 'first' ? first(visible) : last(visible), n, unit);
    if (unit === 'day') return dates(c, col, env, v => ir.op('eq', v, at));
    const months = yearEndOf(unit, args[1]);
    return dates(c, col, env, v => between(v, periodStart(at, unit, months), periodEnd(at, unit, months)));
  };
}

// STARTOFMONTH and ENDOFMONTH and their kind: the first (last) date the column holds in the
// period of the first (last) visible date (STARTOFYEAR, ENDOFYEAR: of its year that ends on
// the year-end argument). FIRSTDATE, LASTDATE: the first (last) visible.
function edge(unit, side) {
  return (c, args, env, ast) => {
    const { col, visible } = datesOf(c, args[0], env, ast.fn);
    if (!unit) {
      const v = side === 'start' ? first(visible) : last(visible);
      return dates(c, col, env, x => ir.op('eq', x, v));
    }
    const at = side === 'start' ? first(visible) : last(visible), months = yearEndOf(unit, args[1]);
    const inPeriod = dates(c, col, env, x => between(x, periodStart(at, unit, months), periodEnd(at, unit, months)));
    const v = side === 'start' ? first(inPeriod) : last(inPeriod);
    return dates(c, col, env, x => ir.op('eq', x, v));
  };
}

// TOTALYTD(expr, dates, [filter], [year end]) is CALCULATE(expr, DATESYTD(dates), filter).
function total(fn) {
  return (c, args, env) => {
    let filterArg = args[2], yearEnd = args[3];
    if (filterArg?.k === 'str') { yearEnd = filterArg; filterArg = null; }
    const dateArgs = [args[1], ...(fn === 'DATESYTD' && yearEnd ? [yearEnd] : [])];
    const call = { k: 'call', fn: 'CALCULATE', args: [args[0], { k: 'call', fn, args: dateArgs }, ...(filterArg && filterArg.k !== 'empty' ? [filterArg] : [])] };
    return c.scalar(call, env);
  };
}

// CLOSINGBALANCEMONTH(expr, dates): expr on ENDOFMONTH(dates), the last date the column
// holds in the period of the last visible date (a period that runs past the date table
// closes on its last date); OPENING: on the day before the period's first day. The year
// ones take a year end, after the filter or in its place.
function balance(unit, side) {
  return (c, args, env, ast) => {
    let filterArg = args[2];
    if (filterArg?.k === 'str') filterArg = null;
    const { col, visible } = datesOf(c, args[1], env, ast.fn);
    const months = yearEndOf(unit, args[2]?.k === 'str' ? args[2] : args[3]);
    let at;
    if (side === 'closing') {
      const end = last(visible);
      at = last(dates(c, col, env, x => between(x, periodStart(end, unit, months), periodEnd(end, unit, months))));
    } else {
      // The day before the period; on a date table not marked as one (gaps), the column's last
      // date before it (Power BI: February's opening balance on a table whose January ends on
      // the 28th is the 28th's: adv-fe-cal-classic-endofmonth-openingbalance).
      const start = periodStart(first(visible), unit, months);
      at = col.table.dataCategory === 'Time' ? shift(start, -1, 'day') : last(dates(c, col, env, x => ir.op('lt', x, start)));
    }
    const t = dates(c, col, env, x => ir.op('eq', x, at));
    // CALCULATE(expr, t, filter): t replaces the filters on its column (on a date table, on the
    // whole table), and the filter argument is applied with it.
    const f = [c.tableFilter(t, env.ctx)].flat().filter(Boolean);
    const ctx = c.calculateCtx(filterArg && filterArg.k !== 'empty' ? [filterArg] : [], env, false, f);
    return c.scalar(args[0], { ...env, ctx, rows: [] });
  };
}

// CALENDARAUTO([fiscal year end month]): every day of the (fiscal) years the model's dates
// span (its date columns, not calculated ones).
function calendarAuto(c, args, env) {
  const end = args[0] && args[0].k !== 'empty' ? Number(args[0].v) : 12;
  if (!(end >= 1 && end <= 12)) throw semantic('CALENDARAUTO takes a month, 1 to 12');
  const months = end % 12;
  const cols = [...c.model.tables.values()].filter(t => !t.calc && !t.calcGroup)
    .flatMap(t => t.columns.filter(x => x.type === 'datetime' && !x.expr));
  if (!cols.length) throw semantic('CALENDARAUTO: the model has no date column');
  const each = f => cols.map(x => { const s = c.scan(x.table, new Ctx([], env.ctx.mods)), r = ir.rowOf(s); return ir.agg(f, s, r, ir.col(r, x), 'datetime'); });
  const lo = startOfYear(ir.fn('least', each('min'), 'datetime'), months);
  const hi = endOfYear(ir.fn('greatest', each('max'), 'datetime'), months);
  return { k: 'series', start: lo, end: hi, step: ir.lit(1), cols: [{ name: 'Date', lineage: null, t: 'datetime' }], base: null };
}

export const table = {
  CALENDARAUTO: calendarAuto,
  DATESYTD: cal(toDate('year'), K.toDate('year', 'DATESYTD')), DATESQTD: cal(toDate('quarter'), K.toDate('quarter', 'DATESQTD')),
  DATESMTD: cal(toDate('month'), K.toDate('month', 'DATESMTD')), DATESWTD: cal(null, K.toDate('week', 'DATESWTD')),
  DATESBETWEEN: cal(datesBetween, K.datesBetween), DATESINPERIOD: cal(datesInPeriod, K.datesInPeriod),
  DATEADD: cal(dateAdd, K.dateAdd), SAMEPERIODLASTYEAR: cal(dateAdd, K.dateAdd),
  PARALLELPERIOD: cal(parallelPeriod, K.parallelPeriod),
  PREVIOUSDAY: cal(period('day', -1, 'first'), K.period('day', -1, 'PREVIOUSDAY')),
  PREVIOUSWEEK: cal(null, K.period('week', -1, 'PREVIOUSWEEK')),
  PREVIOUSMONTH: cal(period('month', -1, 'first'), K.period('month', -1, 'PREVIOUSMONTH')),
  PREVIOUSQUARTER: cal(period('quarter', -1, 'first'), K.period('quarter', -1, 'PREVIOUSQUARTER')),
  PREVIOUSYEAR: cal(period('year', -1, 'first'), K.period('year', -1, 'PREVIOUSYEAR')),
  NEXTDAY: cal(period('day', 1, 'last'), K.period('day', 1, 'NEXTDAY')),
  NEXTWEEK: cal(null, K.period('week', 1, 'NEXTWEEK')),
  NEXTMONTH: cal(period('month', 1, 'last'), K.period('month', 1, 'NEXTMONTH')),
  NEXTQUARTER: cal(period('quarter', 1, 'last'), K.period('quarter', 1, 'NEXTQUARTER')),
  NEXTYEAR: cal(period('year', 1, 'last'), K.period('year', 1, 'NEXTYEAR')),
  STARTOFWEEK: cal(null, K.edge('week', 'start', 'STARTOFWEEK')), ENDOFWEEK: cal(null, K.edge('week', 'end', 'ENDOFWEEK')),
  STARTOFMONTH: cal(edge('month', 'start'), K.edge('month', 'start', 'STARTOFMONTH')),
  STARTOFQUARTER: cal(edge('quarter', 'start'), K.edge('quarter', 'start', 'STARTOFQUARTER')),
  STARTOFYEAR: cal(edge('year', 'start'), K.edge('year', 'start', 'STARTOFYEAR')),
  ENDOFMONTH: cal(edge('month', 'end'), K.edge('month', 'end', 'ENDOFMONTH')),
  ENDOFQUARTER: cal(edge('quarter', 'end'), K.edge('quarter', 'end', 'ENDOFQUARTER')),
  ENDOFYEAR: cal(edge('year', 'end'), K.edge('year', 'end', 'ENDOFYEAR')),
  FIRSTDATE: cal(edge(null, 'start'), K.edge(null, 'start', 'FIRSTDATE')), LASTDATE: cal(edge(null, 'end'), K.edge(null, 'end', 'LASTDATE')),
};

export const scalar = {
  TOTALYTD: total('DATESYTD'), TOTALQTD: total('DATESQTD'), TOTALMTD: total('DATESMTD'), TOTALWTD: total('DATESWTD'),
  CLOSINGBALANCEWEEK: cal(null, K.balance('week', 'closing', 'CLOSINGBALANCEWEEK'), 1),
  OPENINGBALANCEWEEK: cal(null, K.balance('week', 'opening', 'OPENINGBALANCEWEEK'), 1),
  CLOSINGBALANCEMONTH: cal(balance('month', 'closing'), K.balance('month', 'closing', 'CLOSINGBALANCEMONTH'), 1),
  CLOSINGBALANCEQUARTER: cal(balance('quarter', 'closing'), K.balance('quarter', 'closing', 'CLOSINGBALANCEQUARTER'), 1),
  CLOSINGBALANCEYEAR: cal(balance('year', 'closing'), K.balance('year', 'closing', 'CLOSINGBALANCEYEAR'), 1),
  OPENINGBALANCEMONTH: cal(balance('month', 'opening'), K.balance('month', 'opening', 'OPENINGBALANCEMONTH'), 1),
  OPENINGBALANCEQUARTER: cal(balance('quarter', 'opening'), K.balance('quarter', 'opening', 'OPENINGBALANCEQUARTER'), 1),
  OPENINGBALANCEYEAR: cal(balance('year', 'opening'), K.balance('year', 'opening', 'OPENINGBALANCEYEAR'), 1),
};

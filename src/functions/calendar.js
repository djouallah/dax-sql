// Calendar-based time intelligence: a time intelligence function given a calendar (a model's
// calendar, by name: 'Gregorian Calendar') in place of a date column. A calendar names the
// columns of its table that hold each unit (year, quarter, month, week, date and the partial
// ones: month of year, day of week, ...) and its time-related columns. Power BI's answers:
//   - periods are the values of a unit's primary column, in their order, and only those the
//     table holds: the month before 2024-12 is 2024-03 when the table has none between;
//   - the context's grain is the finest unit of the columns it filters (a filter on Month Name
//     is at month; on Day of Month at date); a filter on a unit the calendar does not have is
//     an error ("the 'Week' category must be tagged"), as is a function on a unit it lacks;
//   - DATEADD (and SAMEPERIODLASTYEAR) moves each period of the grain to the one at the same
//     position in the period `n` units away: the 3rd date of a month, the 2nd month of a
//     quarter. EXTENDING (the default) takes the moved period's rest after the last of its
//     period, ENDALIGNED moves the last to the last; ANCHORED moves a position the period
//     lacks to its last, BLANKS (the default) to nothing;
//   - as a filter, the result replaces the filters on every column a calendar of the table
//     tags, and (but for DATEADD and SAMEPERIODLASTYEAR) on the calendar's time-related ones;
//     the table's other columns keep theirs.
import * as ir from '../ir.js';
import { Ctx } from '../context.js';
import { semantic } from '../errors.js';

const COMPLETE = { date: 'date', dayOfYear: 'date', dayOfQuarter: 'date', dayOfMonth: 'date', dayOfWeek: 'date',
  week: 'week', weekOfYear: 'week', weekOfQuarter: 'week', weekOfMonth: 'week',
  month: 'month', monthOfYear: 'month', monthOfQuarter: 'month', quarter: 'quarter', quarterOfYear: 'quarter', year: 'year' };
const RANK = { date: 0, week: 1, month: 2, quarter: 3, year: 4 };
const cap = u => u[0].toUpperCase() + u.slice(1);

// The calendar an argument names, or null: a name that is no variable, query table or table.
export function calendarArg(c, ast, env) {
  if (ast?.k !== 'name' || !c.model.calendar) return null;
  const n = ast.name.toLowerCase();
  if (env.vars?.has(n) || env.queryTables?.has(n) || c.model.hasTable(ast.name)) return null;
  return c.model.calendar(ast.name);
}

// A partial unit names a period with the unit it is of: a month of year with a year is a month.
const OF = { dayOfMonth: 'month', dayOfWeek: 'week', dayOfYear: 'year', dayOfQuarter: 'quarter', monthOfYear: 'year',
  monthOfQuarter: 'quarter', weekOfYear: 'year', weekOfQuarter: 'quarter', weekOfMonth: 'month', quarterOfYear: 'year' };

// Whether a period of unit `l` lies in one of unit `x`: a quarter in a year, a week in its year.
const within = (l, x) => l === x || (x === 'year' && ['quarter', 'month', 'week'].includes(l)) || (x === 'quarter' && l === 'month');

// The calendar as a function `what` uses it, with the units it needs: its date column, the
// context's grain and what its result clears as a filter. A filter's unit is its column's in
// any calendar of the table (a filter on the Gregorian year is on the year of the ISO one too).
// The grain is the finest period the filtered units name: a complete unit, or a partial one
// with the unit it is of (Day of Week alone names no period: under it, a year to date runs to
// the year's end). That period the calendar lacks is an error (the 'Week' category must be
// tagged); under DATEADD and SAMEPERIODLASTYEAR, so is any unit of the finest level it lacks.
function use(c, cal, env, what, units, lateral = false) {
  const missing = u => semantic(`'${what}' uses calendar '${cal.name}', which does not define all the categories that are required for this operation. ${u}`);
  for (const u of ['date', ...units]) if (!cal.units.has(u)) throw missing(`At minimum, ensure the '${cap(u)}' category is tagged.`);
  const ctx = c.transition(env);
  const unitOf = cal.table.unitOf ?? new Map();
  const filtered = new Set();
  for (const f of ctx.filters) if (!f.base) for (const col of f.cols) if (unitOf.has(col)) filtered.add(unitOf.get(col));
  const must = u => { throw missing(`Based on the input columns to the function, the '${cap(u)}' category must be tagged.`); };
  if (lateral && filtered.size) {
    const finest = Math.min(...[...filtered].map(u => RANK[COMPLETE[u]]));
    const at = [...filtered].filter(u => RANK[COMPLETE[u]] === finest);
    if (!at.some(u => u === 'date' && cal.units.has(u))) for (const u of at) if (!cal.units.has(u)) must(u);
  }
  // Under another calendar's function's dates, a unit of that calendar this one lacks is an
  // error (Power BI's answers: a Gregorian year to date under the ISO calendar's previous week).
  for (const f of ctx.filters) if (f.calendar && f.calendar !== cal) for (const u of f.calendar.units.keys()) if (!cal.units.has(u)) must(u);
  const levels = new Set([...filtered].filter(u => COMPLETE[u] === u));
  for (let grew = true; grew;) {
    grew = false;
    for (const u of filtered) {
      if (!OF[u] || levels.has(COMPLETE[u])) continue;
      if ([...levels].some(l => RANK[l] > RANK[COMPLETE[u]] && within(l, OF[u]))) { levels.add(COMPLETE[u]); grew = true; }
    }
  }
  let grain = null;
  for (const l of levels) if (grain == null || RANK[l] < RANK[grain]) grain = l;
  if (grain != null && !cal.units.has(grain)) must(grain);
  const clears = new Set([...unitOf.keys(), ...(lateral ? [] : cal.table.timeRelated ?? [])]);
  return { cal, ctx, env, grain, clears, lateral, date: cal.units.get('date').primary, key: u => cal.units.get(u === 'day' ? 'date' : u).primary };
}

const and = (...a) => a.reduce((x, y) => ir.op('and', x, y));
const one = (cond) => ir.kase([[cond, ir.lit(1)]], ir.BLANK, 'int');

// The table's rows (whatever is filtered), distinct on `cols`.
function all(c, k, env, cols, blank = false) {
  return ir.values(k.cal.table, new Ctx([], env.ctx.mods), cols, (t, x) => c.scan(t, x), blank && c.blankRowRels(k.cal.table).length > 0);
}
// The values of `col` the context leaves.
function visible(c, k, cols) {
  return ir.values(k.cal.table, k.ctx, cols, (t, x) => c.scan(t, x));
}
// agg over `src` (its row r) of `arg(r)`.
function over(src, f, arg, t) {
  const r = ir.rowOf(src, 'table');
  return ir.agg(f, src, r, arg(r), t);
}
const colOf = (r, i) => ir.col(r, i);

// The function's result: rows of the calendar's primary columns (and, but for DATEADD and
// SAMEPERIODLASTYEAR, its time-related ones), in the table's order, as Power BI returns them:
// as a filter they are what a later calendar function reads the grain from, and a function
// of one date column takes none of them (PREVIOUSDAY(PREVIOUSMONTH(calendar)) is an error).
function outCols(k) {
  const want = new Set([...[...k.cal.units.values()].map(u => u.primary), ...(k.lateral ? [] : k.cal.related)]);
  return k.cal.table.columns.filter(c => want.has(c));
}
function result(k, t) {
  t.calendarClears = k.clears;
  t.calendar = k.cal;
  return t;
}
// The rows of the table for which pred holds (pred reads the row: the date, then `cols`).
function datesWhere(c, k, env, cols, pred, blank = false) {
  const out = outCols(k);
  const read = [k.date, ...cols];
  for (const x of out) if (!read.includes(x)) read.push(x);
  const src = all(c, k, env, read, blank);
  const r = ir.rowOf(src, 'table');
  const kept = ir.filter(src, r, pred(r));
  const kr = ir.rowOf(kept, 'table');
  return result(k, ir.project(kept, kr, out.map(x => ({ name: x.name, expr: ir.col(kr, read.indexOf(x)), lineage: x, t: x.type }))));
}
// The value of `col` on the row of date `d`.
function at(c, k, env, col, d) {
  return over(all(c, k, env, [k.date, col]), 'max', r => ir.kase([[ir.op('eq', colOf(r, 0), d), colOf(r, 1)]], ir.BLANK, col.type), col.type);
}
// The first (last) date of the visible periods of the grain: a month on a filter of the month
// runs to its end, whatever else (a time-related column) the context filters.
function edgeVisible(c, k, f) {
  if (k.grain == null || k.grain === 'date') return over(visible(c, k, [k.date]), f, r => colOf(r, 0), k.date.type);
  const G = k.key(k.grain), vis = visible(c, k, [G]);
  return over(all(c, k, k.env, [k.date, G]), f, r => ir.kase([[{ k: 'insub', e: [colOf(r, 1)], src: vis, t: 'bool', nn: true }, colOf(r, 0)]], ir.BLANK, k.date.type), k.date.type);
}
const firstVisible = (c, k) => edgeVisible(c, k, 'min');
const lastVisible = (c, k) => edgeVisible(c, k, 'max');

// DATESYTD and its kind: the dates of the period of the last visible date, to that date.
export function toDate(unit, what) {
  return (c, cal, args, env) => {
    const k = use(c, cal, env, what, [unit]);
    const end = lastVisible(c, k), K = k.key(unit), p = at(c, k, env, K, end);
    return datesWhere(c, k, env, [K], r => and(ir.op('eq', colOf(r, 1), p), ir.op('le', colOf(r, 0), end)));
  };
}

// PREVIOUSMONTH and its kind: the period before the one of the first visible date (NEXT: after
// the last's), the table's next period in order; a day is the table's date before (after).
export function period(unit, n, what) {
  return (c, cal, args, env) => {
    const k = use(c, cal, env, what, unit === 'day' ? [] : [unit]);
    const K = k.key(unit);
    const from = n < 0 ? firstVisible(c, k) : lastVisible(c, k);
    const p = unit === 'day' ? from : at(c, k, env, K, from);
    const near = over(all(c, k, env, [K]), n < 0 ? 'max' : 'min', r => ir.kase([[ir.op(n < 0 ? 'lt' : 'gt', colOf(r, 0), p), colOf(r, 0)]], ir.BLANK, K.type), K.type);
    return unit === 'day' ? datesWhere(c, k, env, [], r => ir.op('eq', colOf(r, 0), near))
      : datesWhere(c, k, env, [K], r => ir.op('eq', colOf(r, 1), near));
  };
}

// STARTOFMONTH, ENDOFMONTH and their kind: the first (last) date of the period of the first
// (last) visible date. FIRSTDATE, LASTDATE: the first (last) visible.
export function edge(unit, side, what) {
  return (c, cal, args, env) => {
    const k = use(c, cal, env, what, unit ? [unit] : []);
    const d = side === 'start' ? firstVisible(c, k) : lastVisible(c, k);
    if (!unit) return datesWhere(c, k, env, [], r => ir.op('eq', colOf(r, 0), d));
    const K = k.key(unit), p = at(c, k, env, K, d);
    const e = over(all(c, k, env, [k.date, K]), side === 'start' ? 'min' : 'max', r => ir.kase([[ir.op('eq', colOf(r, 1), p), colOf(r, 0)]], ir.BLANK, k.date.type), k.date.type);
    return datesWhere(c, k, env, [], r => ir.op('eq', colOf(r, 0), e));
  };
}

// The members of the grain (key G) with their period of `unit` (key U): [U, G, idx (the
// period's place among the table's periods), pos (the member's place in its period), len
// (the members of its period)].
function members(c, k, env, U, G) {
  const periods = all(c, k, env, [U]);
  const m = all(c, k, env, [U, G]);
  const r = ir.rowOf(m, 'table');
  const idx = over(periods, 'count0', p => one(ir.op('le', colOf(p, 0), colOf(r, 0))), 'int');
  const pos = over(m, 'count0', q => one(and(ir.op('eq', colOf(q, 0), colOf(r, 0)), ir.op('le', colOf(q, 1), colOf(r, 1)))), 'int');
  const len = over(m, 'count0', q => one(ir.op('eq', colOf(q, 0), colOf(r, 0))), 'int');
  return ir.project(m, r, [
    { name: U.name, expr: colOf(r, 0), lineage: null, t: U.type },
    { name: G.name, expr: colOf(r, 1), lineage: null, t: G.type },
    { name: 'idx', expr: idx, lineage: null, t: 'int' },
    { name: 'pos', expr: pos, lineage: null, t: 'int' },
    { name: 'len', expr: len, lineage: null, t: 'int' },
  ]);
}

const OPTION = ast => ast && ast.k === 'name' ? ast.name.toUpperCase() : null;

// The keys (of the grain's column G) the visible members of `vis` move to, `n` periods of
// `unit` away: a list of tables of one column, the moved keys (a key for each member moved,
// so a position ANCHORED to the last is there as often as it is moved to it).
function moved(c, k, env, unit, n, extension, truncation, G, vis) {
  const U = k.key(unit);
  const mx = members(c, k, env, U, G);
  const mr = ir.rowOf(mx, 'table');
  const from = ir.filter(mx, mr, { k: 'insub', e: [colOf(mr, 1)], src: vis, t: 'bool', nn: true });
  const fr = ir.rowOf(from, 'table');
  const last = ir.op('eq', colOf(fr, 3), colOf(fr, 4));
  const target = over(mx, 'max', t => {
    let pos = ir.op('eq', colOf(t, 3), colOf(fr, 3));
    if (truncation === 'ANCHORED') pos = ir.op('or', pos, and(ir.op('gt', colOf(fr, 3), colOf(t, 4)), ir.op('eq', colOf(t, 3), colOf(t, 4))));
    if (extension === 'ENDALIGNED') pos = ir.kase([[last, ir.op('eq', colOf(t, 3), colOf(t, 4))]], pos, 'bool');
    return ir.kase([[and(ir.op('eq', colOf(t, 2), ir.op('add', colOf(fr, 2), n)), pos), colOf(t, 1)]], ir.BLANK, G.type);
  }, G.type);
  const main = ir.project(from, fr, [{ name: G.name, expr: target, lineage: null, t: G.type }]);
  const out = [main];
  // The blank row visible (its period before the first, at place 0): the members of the period
  // n away (Power BI: the blank week a week on is the first week, adv-fe-cal-iso-dateadd-week-forward).
  // (Moved back, or not at all, the blank row's period lands on none: a constant n of 1 or more
  // only.)
  if (c.blankRowRels(k.cal.table).length && !(n.k === 'lit' && typeof n.v === 'number' && n.v < 1)) {
    const bv = ir.values(k.cal.table, k.ctx, [G], (t, x) => c.scan(t, x), true), bvr = ir.rowOf(bv, 'table');
    const seen = ir.exists(ir.filter(bv, bvr, ir.fn('isblank', [colOf(bvr, 0)], 'bool', { nn: true })));
    const br = ir.rowOf(mx, 'table');
    const lands = ir.filter(mx, br, and(ir.op('eq', colOf(br, 2), n), seen));
    const lr = ir.rowOf(lands, 'table');
    out.push(ir.project(lands, lr, [{ name: G.name, expr: colOf(lr, 1), lineage: null, t: G.type }]));
  }
  if (extension === 'EXTENDING') {
    // After the last of its period, the rest of the moved period.
    const er = ir.rowOf(mx, 'table');
    const lr = ir.rowOf(from, 'table');
    const ends = ir.filter(from, lr, and(ir.op('eq', colOf(lr, 3), colOf(lr, 4)),
      ir.op('eq', colOf(lr, 2), ir.op('sub', colOf(er, 2), n)), ir.op('lt', colOf(lr, 3), colOf(er, 3))));
    const rest = ir.filter(mx, er, ir.exists(ends));
    const rr = ir.rowOf(rest, 'table');
    out.push(ir.project(rest, rr, [{ name: G.name, expr: colOf(rr, 1), lineage: null, t: G.type }]));
  }
  return out;
}

// The rows of the moved keys. Moved dates are a row each (a date ANCHORED to by several is
// there as often), their columns those of the date's row.
function datesOfKeys(c, k, env, G, keys) {
  const out = outCols(k);
  if (G === k.date) {
    const parts = keys.map(t => {
      const r = ir.rowOf(t, 'table');
      const kept = ir.filter(t, r, ir.op('not', ir.fn('isblank', [colOf(r, 0)], 'bool', { nn: true })));
      const kr = ir.rowOf(kept, 'table');
      return ir.project(kept, kr, out.map(x => ({ name: x.name, expr: x === k.date ? colOf(kr, 0) : at(c, k, env, x, colOf(kr, 0)), lineage: x, t: x.type })));
    });
    const cols = out.map(x => ({ name: x.name, lineage: x, t: x.type }));
    return result(k, parts.length === 1 ? parts[0] : { k: 'union', srcs: parts, cols, base: null });
  }
  const src = keys.length === 1 ? keys[0] : { k: 'union', srcs: keys, cols: keys[0].cols, base: null };
  return datesWhere(c, k, env, [G], r => ({ k: 'insub', e: [colOf(r, 1)], src, t: 'bool', nn: true }));
}

// DATEADD(calendar, n, unit[, extension][, truncation]); SAMEPERIODLASTYEAR(calendar).
export function dateAdd(c, cal, args, env, ast) {
  const sply = ast.fn === 'SAMEPERIODLASTYEAR';
  let unit = sply ? 'year' : unitOf(args[2], ast.fn);
  const k = use(c, cal, env, ast.fn, unit === 'day' ? [] : [unit], true);
  const n = sply ? ir.lit(-1) : c.scalar(args[1], env);
  // SAMEPERIODLASTYEAR moves PRECISE (Power BI's answers: March, the last month of its year in
  // the table, is last year's March alone, not with the months after it).
  let extension = sply ? 'PRECISE' : 'EXTENDING', truncation = 'BLANKS';
  for (const a of args.slice(3)) {
    const o = OPTION(a);
    if (o === 'PRECISE' || o === 'EXTENDING' || o === 'ENDALIGNED') extension = o;
    else if (o === 'BLANKS' || o === 'ANCHORED') truncation = o;
    else if (a && a.k !== 'empty') throw semantic(`${ast.fn}: expected PRECISE, EXTENDING or ENDALIGNED, then BLANKS or ANCHORED`);
  }
  if (unit === 'day') unit = 'date';
  // The grain: the context's, or the unit's when it is coarser than the unit or there is none.
  const grain = k.grain == null || RANK[k.grain] > RANK[unit] ? unit : k.grain;
  const G = k.key(grain);
  const vis = visible(c, k, [G]);
  return datesOfKeys(c, k, env, G, moved(c, k, env, unit, n, extension, truncation, G, vis));
}

// PARALLELPERIOD(calendar, n, unit): the whole periods `n` away from those of the first to the
// last visible date.
export function parallelPeriod(c, cal, args, env, ast) {
  const unit = unitOf(args[2], ast.fn);
  const k = use(c, cal, env, ast.fn, [unit]);
  const n = c.scalar(args[1], env), K = k.key(unit);
  const periods = all(c, k, env, [K]);
  const idx = v => over(periods, 'count0', p => one(ir.op('le', colOf(p, 0), v)), 'int');
  const lo = ir.op('add', idx(at(c, k, env, K, firstVisible(c, k))), n);
  const hi = ir.op('add', idx(at(c, k, env, K, lastVisible(c, k))), n);
  return datesWhere(c, k, env, [K], r => { const i = idx(colOf(r, 1)); return and(ir.op('ge', i, lo), ir.op('le', i, hi)); });
}

// DATESINPERIOD(calendar, start, n, unit[, PRECISE|ENDALIGNED]): from the start date to the date
// DATEADD moves it to, that one left out.
export function datesInPeriod(c, cal, args, env, ast) {
  let unit = unitOf(args[3], ast.fn);
  const k = use(c, cal, env, ast.fn, unit === 'day' ? [] : [unit]);
  if (unit === 'day') unit = 'date';
  const start = c.scalar(args[1], env), n = c.scalar(args[2], env);
  const o = OPTION(args[4]);
  if (args[4] && args[4].k !== 'empty' && o !== 'PRECISE' && o !== 'ENDALIGNED') throw semantic(`${ast.fn}: expected PRECISE or ENDALIGNED`);
  const U = k.key(unit), G = k.date;
  const mx = members(c, k, env, U, G);
  const pick = (f, cond) => over(mx, f, t => ir.kase([[cond(t), colOf(t, 1)]], ir.BLANK, G.type), G.type);
  const s = t => ir.op('eq', colOf(t, 1), start);
  const sIdx = over(mx, 'max', t => ir.kase([[s(t), colOf(t, 2)]], ir.BLANK, 'int'), 'int');
  const sPos = over(mx, 'max', t => ir.kase([[s(t), colOf(t, 3)]], ir.BLANK, 'int'), 'int');
  const sLast = over(mx, 'max', t => ir.kase([[and(s(t), ir.op('eq', colOf(t, 3), colOf(t, 4))), ir.lit(1)]], ir.BLANK, 'int'), 'int');
  // The start's place in the moved period, or that period's last when it is shorter (ANCHORED).
  const same = t => ir.op('eq', colOf(t, 3), ir.fn('least', [sPos, colOf(t, 4)], 'int'));
  const posOk = t => o === 'ENDALIGNED'
    ? ir.kase([[ir.op('eq', sLast, ir.lit(1)), ir.op('eq', colOf(t, 3), colOf(t, 4))]], same(t), 'bool')
    : same(t);
  const end = pick('max', t => and(ir.op('eq', colOf(t, 2), ir.op('add', sIdx, n)), posOk(t)));
  // A start the table does not hold: back, every date; forward, none, or every date of an Import
  // model (Power BI's answers: adv-fe-cal-datesinperiod-gregorian-months, calendars-datesinperiod-*;
  // Microsoft's reference calls the result undefined).
  // A blank start (the blank row's MAX): the calendar's first date alone (Power BI: its sales
  // on the blank week, adv-fe-cal-iso-rolling-4-weeks-by-week).
  const isBlank = x => ir.fn('isblank', [x], 'bool', { nn: true });
  const given = ir.op('not', isBlank(start));
  const none = and(isBlank(sIdx), given);
  const first = over(all(c, k, env, [G]), 'min', t => colOf(t, 0), G.type);
  const blankStart = v => and(isBlank(start), ir.op('eq', v, first));
  const dated = (v, p) => ir.op('or', blankStart(v), and(given, ir.op('not', isBlank(v)), p));
  const back = v => dated(v, ir.op('or', none, and(ir.op('gt', v, end), ir.op('le', v, start))));
  const ahead = v => and(ir.op('ge', v, start), ir.op('lt', v, end));
  const fwd = v => dated(v, c.options.semantics === 'import' ? ir.op('or', none, ahead(v)) : and(ir.op('not', none), ahead(v)));
  if (n.k === 'lit') return datesWhere(c, k, env, [], r => (n.v < 0 ? back : fwd)(colOf(r, 0)));
  return datesWhere(c, k, env, [], r => ir.kase([[ir.op('lt', n, ir.lit(0)), back(colOf(r, 0))]], fwd(colOf(r, 0)), 'bool'));
}

// DATESBETWEEN(calendar, lo, hi): the dates from lo to hi.
export function datesBetween(c, cal, args, env, ast) {
  const k = use(c, cal, env, ast.fn, []);
  const lo = c.scalar(args[1], env), hi = c.scalar(args[2], env);
  const blank = x => ir.fn('isblank', [x], 'bool', { nn: true });
  return datesWhere(c, k, env, [], r => and(ir.op('or', blank(lo), ir.op('ge', colOf(r, 0), lo)), ir.op('or', blank(hi), ir.op('le', colOf(r, 0), hi))));
}

// CLOSINGBALANCEMONTH(expr, calendar[, filter]) and its kind: expr on the last date of the
// period of the last visible date; OPENING: on the last date before the period of the first.
export function balance(unit, side, what) {
  return (c, cal, args, env) => {
    const k = use(c, cal, env, what, [unit]);
    const K = k.key(unit);
    let d;
    if (side === 'closing') {
      const p = at(c, k, env, K, lastVisible(c, k));
      d = over(all(c, k, env, [k.date, K]), 'max', r => ir.kase([[ir.op('eq', colOf(r, 1), p), colOf(r, 0)]], ir.BLANK, k.date.type), k.date.type);
    } else {
      const p = at(c, k, env, K, firstVisible(c, k));
      d = over(all(c, k, env, [k.date, K]), 'max', r => ir.kase([[ir.op('lt', colOf(r, 1), p), colOf(r, 0)]], ir.BLANK, k.date.type), k.date.type);
    }
    const t = datesWhere(c, k, env, [], r => ir.op('eq', colOf(r, 0), d));
    const filterArg = args[2];
    const f = [c.tableFilter(t, env.ctx)].flat().filter(Boolean);
    const ctx = c.calculateCtx(filterArg && filterArg.k !== 'empty' ? [filterArg] : [], env, false, f);
    return c.scalar(args[0], { ...env, ctx, rows: [] });
  };
}

const UNIT_NAMES = { DAY: 'day', WEEK: 'week', MONTH: 'month', QUARTER: 'quarter', YEAR: 'year' };
function unitOf(ast, what) {
  const u = ast?.k === 'name' ? UNIT_NAMES[ast.name.toUpperCase()] : null;
  if (!u) throw semantic(`${what}: expected DAY, WEEK, MONTH, QUARTER or YEAR`);
  return u;
}

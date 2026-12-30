// Table functions, the CALCULATE modifiers (ALL and its kind, USERELATIONSHIP, CROSSFILTER),
// and SUMMARIZECOLUMNS.
import * as ir from '../ir.js';
import { rowsTable } from '../ir.js';
import { Ctx, narrow } from '../context.js';
import { isDateKey } from '../model.js';
import { semantic, unsupported } from '../errors.js';
import { isDesc, filtersTable } from './aggregate.js';
import { parseExpression } from '../parser.js';

const lc = s => String(s).toLowerCase();
const isModelTableName = (c, ast, env) => ast.k === 'name' && !env.vars.has(lc(ast.name)) && !env.queryTables.has(lc(ast.name)) && c.model.hasTable(ast.name);
const noFilters = ctx => new Ctx([], ctx.mods);

// "name", expression, "name", expression ... from argument `from` on.
function pairs(args, from, what) {
  const out = [];
  for (let i = from; i < args.length; i += 2) {
    if (args[i].k !== 'str' || !args[i + 1]) throw semantic(`${what} expects "name", expression pairs`);
    out.push([args[i].v, args[i + 1]]);
  }
  return out;
}

// An item of SELECTCOLUMNS or ADDCOLUMNS: a plain column keeps its lineage.
function item(c, name, ast, env, named = true) {
  const expr = c.scalar(ast, env);
  const src = expr.k === 'col' && typeof expr.ref === 'number' ? expr.row.cols[expr.ref] : null;
  const lineage = expr.k === 'col' ? (src ? src.lineage : expr.ref) : null;
  return { name, expr, lineage, t: expr.t, named: named || src?.named };
}

// --- reading the model ------------------------------------------------------------------

// The blank row: VALUES and ALL (and its kind) list it; DISTINCT, ALLNOBLANKROW and a table
// named on its own do not.
const blankOf = (c, t, fn) => fn !== 'ALLNOBLANKROW' && fn !== 'DISTINCT' && c.blankRowRels(t).length > 0;
const rowsOf = (c, t, ctx, fn) => {
  const s = c.scan(t, ctx);
  return blankOf(c, t, fn) ? ir.withBlank(s, t, ctx) : s;
};

function all(c, args, env, ast) {
  if (!args.length) throw semantic(`${ast.fn}() with no argument is only valid as a CALCULATE filter`);
  if (args.length === 1 && isModelTableName(c, args[0], env)) return rowsOf(c, c.model.table(args[0].name), noFilters(env.ctx), ast.fn);
  // ALL(T[a], T[b]): the combinations of values the table holds, filters ignored.
  const cols = args.map(a => c.modelColumn(a, env));
  const t = cols[0].table;
  if (cols.some(x => x.table !== t)) throw semantic(`${ast.fn} takes columns of one table`);
  return ir.values(t, noFilters(env.ctx), cols, (tb, ctx) => c.scan(tb, ctx), blankOf(c, t, ast.fn));
}

function allExcept(c, args, env) {
  if (!isModelTableName(c, args[0], env)) throw semantic('ALLEXCEPT(table, column, ...)');
  const t = c.model.table(args[0].name), keep = new Set(args.slice(1).map(a => c.modelColumn(a, env)));
  // As a table (not a CALCULATE filter), ALL of the table's other columns: their combinations,
  // no filter kept.
  const cols = t.columns.filter(x => !keep.has(x));
  if (!cols.length) throw semantic('ALLEXCEPT as a table names every column of its table');
  // (The table's blank row among them, as ALL's: Power BI's six rows of five products.)
  return ir.values(t, noFilters(env.ctx), cols, (tb, ctx) => c.scan(tb, ctx), blankOf(c, t, 'ALLEXCEPT'));
}

// ALLSELECTED as a table. Of a table: its rows, the columns of its expanded table that some
// shadow filter context covers filtered as the last such says, the others as the filter
// context says. Filters on other tables are not on its columns, and are left out as ALL(T)
// leaves them: one that reaches the table only by filtering it back over a relationship (a
// filter on Product reaching Customer through Sales) does not narrow it. Of columns: their
// values under the last shadow on them only (all their values when there is none).
function allSelected(c, args, env) {
  if (!args.length) throw semantic('ALLSELECTED() with no argument is only valid as a CALCULATE filter');
  if (args.length === 1 && isModelTableName(c, args[0], env)) {
    const t = c.model.table(args[0].name), exp = c.expandedColumns(t, env.ctx);
    return rowsOf(c, t, c.allSelected(env.ctx.remove(x => !exp.has(x)), env, exp), 'ALLSELECTED');
  }
  const list = args.map(a => c.modelColumn(a, env));
  if (list.some(x => x.table !== list[0].table)) throw semantic('ALLSELECTED takes columns of one table');
  const ctx = c.allSelected(noFilters(env.ctx), env, new Set(list), true);
  return ir.values(list[0].table, ctx, list, (tb, x) => c.scan(tb, x), blankOf(c, list[0].table, 'ALLSELECTED'));
}

function valuesFn(c, args, env, ast) {
  const a = args[0];
  if (isModelTableName(c, a, env)) {
    const t = c.model.table(a.name), d = ir.distinct(c.scan(t, env.ctx));
    return blankOf(c, t, ast.fn) ? ir.withBlank(d, t, env.ctx) : d;
  }
  if (a.k === 'col' && a.table && c.model.findColumn(a.table, a.name)) {
    const col = c.modelColumn(a, env);
    return ir.values(col.table, env.ctx, [col], (tb, ctx) => c.scan(tb, ctx), blankOf(c, col.table, ast.fn));
  }
  return ir.distinct(c.table(a, env));
}

function calculateTable(c, args, env) {
  const ctx = c.calculateCtx(args.slice(1), env);
  return c.table(args[0], { ...env, ctx, rows: [] });
}

function relatedTable(c, args, env) {
  if (!isModelTableName(c, args[0], env)) throw semantic('RELATEDTABLE(table)');
  return c.scan(c.model.table(args[0].name), c.transition(env));
}

function filterFn(c, args, env) {
  env = wholeCluster(c, args[0], args[1], 'filter', env) ?? env;
  const src = c.table(args[0], env), row = ir.rowOf(src);
  return ir.filter(src, row, c.scalar(args[1], c.iter(env, row)));
}

// A SUMMARIZE cluster under an iteration of a date key's values whose expression skips the blank
// of a context transition (FILTER(VALUES('Date'[Date]), CALCULATE(...) > 0), SUMX of a
// CALCULATE, LASTNONBLANK): Power BI reads the dates, and a period taken from them (DATESYTD),
// from all the rows of the summarized table, its group's values still filtering: France's dates
// with inventory are those of any sale, and its year to date runs to the last of any sale. An
// expression that keeps the blank's rows (CALCULATE(...) + 1 > 0) iterates the group's dates
// (patterns context-summarize-cluster-filter-transition*, -inventory-forms). The filter
// context so read, or null when it is not the case. `kind`: 'filter' for a condition, 'x' for a
// value whose blank is skipped, 'any' for one that already skips it (LASTNONBLANK).
export function wholeCluster(c, tableAst, body, kind, env) {
  if (!env.ctx.filters.some(f => f.group)) return null;
  const a = tableAst;
  if (!(a?.k === 'call' && (a.fn === 'VALUES' || a.fn === 'DISTINCT') && a.args.length === 1 && a.args[0].k === 'col' && a.args[0].table)) return null;
  const col = c.modelColumn(a.args[0], env);
  if (!isDateKey(c.model, col)) return null;
  const transition = x => x?.k === 'call' && (x.fn === 'CALCULATE' || x.fn === 'CALCULATETABLE')
    || x?.k === 'col' && !x.table && !!c.model.measure(x.name) || x?.k === 'paren' && transition(x.e);
  const num = x => x?.k === 'num' ? Number(x.v) : null;
  const notOf = x => x?.k === 'not' ? x.e : x?.k === 'call' && x.fn === 'NOT' && x.args.length === 1 ? x.args[0] : null;
  const skips = x => {
    if (kind === 'any') return true;
    if (kind === 'x') return transition(x);
    const n = notOf(x);
    if (n) return n.k === 'call' && n.fn === 'ISBLANK' && transition(n.args[0]);
    if (x?.k !== 'bin') return false;
    if (x.op === '&&') return skips(x.l) || skips(x.r);
    const [t, k, op] = transition(x.l) ? [x.l, num(x.r), x.op] : transition(x.r) ? [x.r, num(x.l), { '<': '>', '<=': '>=' }[x.op]] : [];
    return !!t && k != null && (op === '>' && k >= 0 || op === '>=' && k > 0);
  };
  if (!skips(body)) return null;
  // Only for what the summarized table reaches by regular relationships alone: the summarized
  // table's own rows on each date (Sales), and a table a many-to-many relationship filters
  // (Target by brand, Budget by month), are the group's dates' (patterns and edges
  // *-summarize-cluster-sparse-domain*).
  const whole = env.ctx.filters.find(f => f.group && f.whole)?.whole;
  const base = whole?.base;
  const read = tablesRead(c, body);
  if (!base || !read.size) return null;
  // (A many-to-many relationship the expression turns off, CROSSFILTER(..., NONE), filters nothing.)
  const off = [];
  const visit = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'call' && x.fn === 'CROSSFILTER' && x.args[2]?.k === 'name' && /^none$/i.test(x.args[2].name)
      && x.args[0]?.k === 'col' && x.args[1]?.k === 'col') off.push([x.args[0], x.args[1]].map(a => `${a.table}|${a.name}`.toLowerCase()));
    for (const v of Object.values(x)) if (v && typeof v === 'object') visit(v);
  };
  visit(body);
  const key = x => `${x.table.name}|${x.name}`.toLowerCase();
  const isOff = e => off.some(p => p.includes(key(e.here)) && p.includes(key(e.there)));
  for (const T of read) {
    if (T === base) return null;
    if (c.model.inbound(T, c.model.state(env.ctx.mods)).some(e => e.rel.fromCard === 'many' && e.rel.toCard === 'many' && !isOff(e))) return null;
  }
  return { ...env, ctx: wholeCtx(c, env.ctx, col) };
}

// The model tables an expression reads (its measures' too).
function tablesRead(c, ast, out = new Set(), seen = new Set()) {
  const visit = x => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { x.forEach(visit); return; }
    const T = n => c.model.tables.get(String(n).toLowerCase());
    if (x.k === 'name' && T(x.name)) out.add(T(x.name));
    if (x.k === 'col' && x.table && T(x.table)) out.add(T(x.table));
    if (x.k === 'col' && !x.table) {
      const m = c.model.measure(x.name);
      if (m && !seen.has(m)) { seen.add(m); visit(m.ast ?? parseExpression(m.text)); }
    }
    for (const v of Object.values(x)) if (v && typeof v === 'object') visit(v);
  };
  visit(ast);
  return out;
}

// The filter context with each SUMMARIZE cluster's dates (its columns of the iterated column's
// table) those of all the summarized table's rows, its other columns still the group's
// (Inventory of the group's products, ExchangeRate of its currencies); a period read from the
// group's dates (DATESYTD) read again. The group's own values on that table (SUMMARIZE by
// 'Date'[Year]) are taken away (patterns context-summarize-year-lastnonblank-inventory).
function wholeCtx(c, ctx, col) {
  const done = new Set(), groups = new Set(ctx.filters.map(f => f.group).filter(Boolean));
  const onT = x => x.table === col.table;
  let filters = ctx.filters.flatMap(f => {
    if (f.kind === 'bind' && groups.has(f.val.row)) return new Ctx([f]).remove(onT).filters;
    if (!f.group) return [f];
    const rest = f.cols.filter(x => !onT(x)), mine = f.cols.filter(onT);
    const out = rest.length === f.cols.length ? [f] : rest.length ? [narrow(f, rest)] : [];
    if (!f.whole || !mine.length || done.has(f.group)) return out;
    done.add(f.group);
    // (On the date columns the cluster still filters: a CALCULATE's date filter took them away.)
    const on = new Set(ctx.filters.filter(g => g.group === f.group).flatMap(g => g.cols.filter(onT)));
    return [...out, ...[c.tableFilter(f.whole, ctx)].flat().filter(Boolean).flatMap(w => {
      const keep = w.cols.filter(x => on.has(x));
      return keep.length ? [narrow(w, keep)] : [];
    })];
  });
  filters = filters.flatMap(f => {
    if (!f.src?.reanchor) return [f];
    const t = f.src.reanchor(new Ctx(filters.filter(g => g !== f), ctx.mods));
    return [c.tableFilter(t, ctx)].flat().filter(Boolean);
  });
  return new Ctx(filters, ctx.mods);
}

// A column a function adds with the name of one it has, or of another it adds: DAX's error.
function uniqueNames(fn, names, have = []) {
  const seen = new Set(have.map(n => String(n).toLowerCase()));
  for (const n of names) {
    if (seen.has(String(n).toLowerCase())) throw semantic(`Function '${fn}' cannot add column [${n}], as it has the same name with an existing column`);
    seen.add(String(n).toLowerCase());
  }
}
function addColumns(c, args, env) {
  const src = c.table(args[0], env), row = ir.rowOf(src), inner = c.iter(env, row);
  const p = pairs(args, 1, 'ADDCOLUMNS');
  uniqueNames('ADDCOLUMNS', p.map(([n]) => n), src.cols.map(x => x.name));
  return ir.project(src, row, p.map(([n, x]) => item(c, n, x, inner)), true);
}

function selectColumns(c, args, env) {
  const src = c.table(args[0], env), row = ir.rowOf(src), inner = c.iter(env, row);
  const items = [];
  for (let i = 1; i < args.length;) {
    if (args[i].k === 'str') {
      if (!args[i + 1]) throw semantic(`SELECTCOLUMNS: "${args[i].v}" has no expression`);
      items.push(item(c, args[i].v, args[i + 1], inner)); i += 2; continue;
    }
    // SELECTCOLUMNS(t, T[c]): named after the column.
    if (args[i].k !== 'col') throw semantic('SELECTCOLUMNS expects "name", expression pairs');
    items.push(item(c, args[i].name, args[i], inner, false));
    i++;
  }
  uniqueNames('SELECTCOLUMNS', items.map(x => x.name));
  return ir.project(src, row, items);
}

// The columns of a table named by Table[Column] or [Column]: their positions.
function columnsIn(c, t, asts, env, what) {
  return asts.map(a => {
    if (a.k !== 'col') throw semantic(`${what} groups by columns`);
    let i = a.table ? t.cols.findIndex(x => x.lineage && lc(x.lineage.table.name) === lc(a.table) && lc(x.lineage.name) === lc(a.name)) : -1;
    if (i < 0) i = t.cols.findIndex(x => lc(x.name) === lc(a.name) && (!a.table || !x.lineage));
    if (i < 0 && a.table && t.base) {
      // A column of a related table, through the expanded table (SUMMARIZE(Sales, Product[Color])).
      const col = c.model.findColumn(a.table, a.name);
      if (col && c.model.expand(t.base, c.model.state(env.ctx.mods), null, true).has(col.table.name)) return col;
    }
    if (i < 0) throw semantic(`${what}: the table has no column ${a.table ? `'${a.table}'` : ''}[${a.name}]`);
    return i;
  });
}

// How a grouping column is read off a row: a model table's row by the model column, any
// other (or a column added to it) by position.
const keyRef = (row, src, r) => (row.kind === 'scan' && typeof r === 'number' && src.cols[r].lineage ? src.cols[r].lineage : r);

// SUMMARIZE(table, columns..., "name", expression, ...). With ROLLUP(columns...), each level
// of subtotals is the same with fewer of its columns, from the last: its rows are the groups
// of the columns that stay, the others blank, and ISSUBTOTAL(column) in an expression says
// whether the level took that column away. ROLLUPGROUP(columns...) in ROLLUP goes as one.
function summarize(c, args, env) {
  const src = c.table(args[0], env), row = ir.rowOf(src);
  const asts = [], roll = [];
  let i = 1, levels = 0;
  for (; i < args.length; i++) {
    const a = args[i];
    if (a.k === 'col') { asts.push(a); roll.push(-1); continue; }
    if (a.k !== 'call' || a.fn !== 'ROLLUP') break;
    for (const x of a.args) {
      const cols = x.k === 'call' && x.fn === 'ROLLUPGROUP' ? x.args : [x];
      for (const y of cols) { asts.push(y); roll.push(levels); }
      levels++;
    }
  }
  const refs = columnsIn(c, src, asts, env, 'SUMMARIZE');
  const keys = refs.map(r => ir.itemOf(row, keyRef(row, src, r)));
  const ext = pairs(args, i, 'SUMMARIZE');
  const level = j => {
    const on = keys.filter((_, n) => roll[n] < j);
    const grouped = on.length
      ? { k: 'group', src, row, keys: on, items: [], cols: on.map(k => ({ name: k.name, lineage: k.lineage, t: k.t, named: k.named })), base: null }
      // No column left: one row, when the table has one.
      : ir.distinct(ir.project(src, row, []));
    if (!ext.length) return { grouped, on };
    // Its expressions, as ADDCOLUMNS over the groups, each with its group as the filter
    // context (SUMMARIZE's own context transition) and its row. The group is its rows of the
    // table, not only its values: those rows filter the table (its expanded table, for a
    // model table's rows) as a table filter, so a filter that replaces or removes a grouping
    // column's (ALL('Date'[Year]), a filter on a date table's date) still keeps the group's
    // rows. A level with no column left has all the table's rows. ALLSELECTED, putting back
    // the groups' shadow, widens them: the table's rows that have the group's values in the
    // columns it leaves alone, all of the table's when it leaves none (Power BI: by month and
    // customer under ALLSELECTED('Date'), a customer's sales of every month; contoso
    // context-summarize-cluster-allselected-parallelperiod, edges
    // relationships-summarize-cluster-allselected-target).
    const grow = ir.rowOf(grouped, 'table');
    const rolledUp = new Set(keys.filter((_, n) => roll[n] >= j).map(k => k.lineage).filter(Boolean));
    // Each filter knows the table the group's rows are of (whole): a table the cluster reaches by
    // a many-to-many relationship pairs its key from that table's rows (relCond).
    const cluster = (kept, first) => {
      if (!kept.length && !first) return [c.tableFilter(src, env.ctx)].flat().filter(Boolean);
      const frow = ir.rowOf(src);
      const same = kept.map(k => ir.op('eqs', ir.col(frow, keyRef(frow, src, refs[keys.indexOf(k)])), ir.col(grow, on.indexOf(k))));
      const rows = ir.filter(src, frow, same.reduce((a, b) => ir.op('and', a, b), ir.TRUE));
      const widen = drop => cluster(kept.filter(k => !(k.lineage && drop(k.lineage))), false);
      return [c.tableFilter(rows, env.ctx)].flat().filter(Boolean).map(f => ({ ...f, group: grow, whole: src, widen }));
    };
    let ctx = c.transitionRow(env.ctx, grow);
    for (const f of cluster(on, true)) ctx = ctx.add(f);
    // ISINSCOPE: the columns this level groups by (a subtotal's rolled-up ones not among them).
    const inner = { ...c.iter(env, grow), ctx, rolledUp, grouped: new Set(on.map(k => k.lineage).filter(Boolean)) };
    return { grouped, on, grow, items: ext.map(([n, x]) => item(c, n, x, inner)) };
  };
  if (!levels) {
    const { grouped, grow, items } = level(0);
    return ext.length ? ir.project(grouped, grow, items, true) : grouped;
  }
  // The levels, the detail first; a column a level took away is blank in its rows.
  const parts = [];
  for (let j = levels; j >= 0; j--) {
    const { grouped, on, grow, items = [] } = level(j);
    const g = grow ?? ir.rowOf(grouped, 'table');
    const cols = keys.map(k => {
      const n = on.indexOf(k);
      return { ...k, expr: n >= 0 ? ir.col(g, n) : ir.lit(null, k.t) };
    });
    parts.push(ir.project(grouped, g, [...cols, ...items]));
  }
  return { k: 'union', srcs: parts, cols: parts[0].cols, base: null };
}

function groupBy(c, args, env) {
  const src = c.table(args[0], env), row = ir.rowOf(src);
  let i = 1;
  while (i < args.length && args[i].k === 'col') i++;
  const refs = columnsIn(c, src, args.slice(1, i), env, 'GROUPBY');
  const keys = refs.map(r => ir.itemOf(row, keyRef(row, src, r)));
  const inner = { ...env, rows: env.rows, currentGroup: { src, row } };
  const items = pairs(args, i, 'GROUPBY').map(([n, x]) => {
    // Each an aggregation over CURRENTGROUP() (adv-tb-groupby-constant-rejected: a constant is not).
    if (!(x.k === 'call' && x.args?.[0]?.k === 'call' && x.args[0].fn.toUpperCase() === 'CURRENTGROUP'))
      throw semantic("Function 'GROUPBY' scalar expressions have to be Aggregation functions over CurrentGroup(). The expression of each Aggregation has to be either a constant or directly reference the columns in CurrentGroup().");
    const expr = c.scalar(x, inner);
    return { name: n, expr, t: expr.t };
  });
  return { k: 'group', src, row, keys, items, cols: [...keys, ...items].map(k => ({ name: k.name, lineage: k.lineage ?? null, t: k.t, named: k.named })), base: null };
}

function currentGroup(c, args, env) {
  if (!env.currentGroup) throw semantic('CURRENTGROUP() is only valid inside GROUPBY');
  return { k: 'currentgroup', cols: env.currentGroup.src.cols, group: env.currentGroup };
}

// SAMPLE(n, table, order, [ASC|DESC], ...): the table's rows numbered in that order (ROWNUMBER), the
// first, the last and those evenly between kept: positions ROUND(1 + k (N - 1) / (n - 1)), k from 0
// to n - 1 (Power BI's answers: 5 of 12 are 1, 4, 7, 9, 12); all of them when n >= N.
function sample(c, args, env) {
  if (args.length < 2) throw semantic('SAMPLE(n, table, orderBy, [order], ...)');
  const size = c.scalar(args[0], env);
  if (size.k === 'lit' && typeof size.v === 'number' && size.v < 0) throw semantic('SAMPLE function can only be used with a non-negative sample size argument');
  const order = [];
  for (let i = 2; i < args.length;) {
    const dir = args[i + 1]?.k === 'name' && ['ASC', 'DESC'].includes(args[i + 1].name.toUpperCase()) ? args[i + 1].name.toUpperCase() : 'ASC';
    order.push({ ast: args[i], dir });
    i += args[i + 1]?.k === 'name' && ['ASC', 'DESC'].includes(args[i + 1].name.toUpperCase()) ? 2 : 1;
  }
  const by = order.length ? `ORDERBY(${order.map((o, i) => `__sample_o${i}, ${o.dir}`).join(', ')})` : '';
  const text = `VAR __sample_rows = COUNTROWS(__sample_t) VAR __sample_s = DIVIDE(__sample_rows - 1, __sample_n - 1)
    RETURN FILTER(__sample_t, VAR __sample_i = ROWNUMBER(__sample_t${by ? `, ${by}` : ''})
      VAR __sample_k = ROUNDDOWN(DIVIDE(__sample_i - 1, __sample_s), 0)
      RETURN __sample_rows <= __sample_n || __sample_i = 1 && __sample_n >= 1
        || __sample_n > 1 && (ROUND(1 + __sample_k * __sample_s, 0) = __sample_i || ROUND(1 + (__sample_k + 1) * __sample_s, 0) = __sample_i))`;
  const vars = new Map(env.vars);
  vars.set('__sample_t', { ast: args[1], env });
  vars.set('__sample_n', { ast: args[0], env });
  order.forEach((o, i) => vars.set(`__sample_o${i}`, { ast: o.ast, env, lazy: true }));
  return c.table(parseExpression(text), { ...env, vars });
}

// SAMPLEAXISWITHLOCALMINMAX(size, table, axis, measure, ..., minResolution, ...): a line chart's
// sample of the table along its axis. A table of no more rows than the size is itself (Power BI's
// answers, visuals-line-chart-sampleaxis); a larger one, sampled, does not work yet.
function sampleAxis(c, args, env) {
  if (args.length < 5) throw semantic('SAMPLEAXISWITHLOCALMINMAX(size, table, axis, measure, minResolution, ...)');
  const text = `FILTER(__sample_t, IF(COUNTROWS(__sample_t) <= __sample_n, TRUE(),
    ERROR("SAMPLEAXISWITHLOCALMINMAX over more rows than its size does not work yet")))`;
  const vars = new Map(env.vars);
  vars.set('__sample_t', { ast: args[1], env });
  vars.set('__sample_n', { ast: args[0], env });
  return c.table(parseExpression(text), { ...env, vars });
}

function topCount(n) {
  // The count rounded to a whole number (TOPN(2.5, ...) is 3 rows).
  return n.k === 'lit' && typeof n.v === 'number' && !Number.isInteger(n.v)
    ? ir.lit(Math.sign(n.v) * Math.round(Math.abs(n.v)), 'int') : n;
}

function topN(c, args, env) {
  let n = topCount(c.scalar(args[0], env));
  let src = c.table(args[1], env);
  // A column of numbers of either kind (ir.kindOf, `varies`): its kind a column too, to order by next.
  const shown = src.cols, items = src.items ?? [];
  const kinds = src.k === 'project' ? items.map((it, i) => (it.expr.kinds && it.expr.varies ? i : -1)).filter(i => i >= 0) : [];
  if (kinds.length) src = ir.project(src.src, src.row, [...items, ...kinds.map(i => ({ name: `\u0000kind${i}`, expr: items[i].expr.kinds, t: 'int' }))], src.keep);
  const row = ir.rowOf(src), first = shown.length - items.length;
  const at = new Map(kinds.map((i, j) => [first + i, shown.length + j]));
  const inner = c.iter(env, row), order = [];
  for (let i = 2; i < args.length; i += 2) {
    const expr = c.scalar(args[i], inner), desc = isDesc(args[i + 1], true);
    order.push({ expr, desc });
    if (expr.k === 'col' && expr.row === row && at.has(expr.ref)) order.push({ expr: ir.col(row, at.get(expr.ref)), desc });
  }
  // No order: N of its rows, any (here those first by every column, so N and no ties).
  if (!order.length) src.cols.forEach((_, i) => order.push({ expr: ir.col(row, i), desc: false }));
  // Ordered by a text column read cut (trailingSpaces): Power BI's page-size error where a cut
  // value is compared with another row (adv-fe-data-long-text-topn-all; one row alone answers).
  const cut = order.filter(o => c.cutText(o.expr));
  if (cut.length) {
    const r1 = ir.rowOf(src), r2 = ir.rowOf(src);
    const anyCut = ir.agg('max', src, r1, ir.kase([[cut.map(o => c.isCut(ir.col(r1, o.expr.ref))).reduce((a, b) => ir.op('or', a, b)), ir.lit(1)]], ir.BLANK, 'int'), 'int');
    const rows = ir.agg('countrows', src, r2, null, 'int');
    n = ir.kase([[ir.op('and', ir.op('eq', anyCut, ir.lit(1)), ir.op('gt', rows, ir.lit(1))), c.pageError()]], n, n.t);
  }
  const top = { k: 'topn', src, row, n, order, cols: src.cols, base: src.base };
  if (!kinds.length) return top;
  const r = ir.rowOf(top);
  return ir.project(top, r, shown.map((_, i) => ir.itemOf(r, i)));
}

// expression, [order], expression, [order] ... from argument `from` on, the order ASC or DESC
// (or 1, 0, TRUE, FALSE) and `desc` when left out.
function orderBy(c, args, from, env, desc) {
  const order = [];
  for (let i = from; i < args.length; i++) {
    const expr = c.scalar(args[i], env), d = args[i + 1];
    const given = d && (d.k === 'num' || d.k === 'bool' || d.k === 'empty' || d.k === 'name' && /^(ASC|DESC)$/i.test(d.name));
    order.push({ expr, desc: given ? isDesc(d, desc) : desc, t: expr.t });
    if (given) i++;
  }
  return order;
}

// Import can page a scan and its stored columns, not a calculation or a grouping.
// VALUES of a key needs no grouping. Its generated blank is added after the page.
function topNSkip(c, args, env) {
  const incompatible = () => semantic('The TOPNSKIP function is incompatible with the DirectQuery data source, as it does not support skipping rows before returning results.');
  if (c.options.semantics !== 'import' || args.length > 5) throw incompatible();
  const input = c.table(args[2], env);
  const src = input.k === 'withblank' ? input.src : input;
  let scan = src;
  if (scan.k === 'distinct' && (scan.base || scan.cols.some(x => x.lineage?.unique))) scan = scan.src;
  if (scan.k === 'project' && !scan.keep && scan.items.every(i => i.lineage && !i.lineage.expr)) scan = scan.src;
  if (scan.k === 'filter') scan = scan.src;
  if (scan.k !== 'scan') throw incompatible();
  const row = ir.rowOf(src), order = orderBy(c, args, 3, c.iter(env, row), true);
  if (order.length > 1 || order.some(o => o.expr.k !== 'col' || o.expr.row !== row)) throw incompatible();
  for (const o of order) o.blanks = o.desc ? 'last' : 'first';
  const n = topCount(c.scalar(args[0], env)), skip = c.scalar(args[1], env);
  if (ir.freeRows(n).size || ir.freeRows(skip).size) throw incompatible();
  // Even 1.0 as the skip yields no stored rows: the skip must be a whole number.
  const page = skip.t !== 'int' && skip.t !== 'blank' ? ir.filter(src, row, ir.FALSE)
    : { k: 'topn', src, row, order, n, skip, cols: src.cols, base: src.base };
  return input.k === 'withblank' ? { ...input, src: page } : page;
}

// The columns two tables join on, as [left position, right position]: those of the same
// lineage, and those of the same name that both lack one. Those must be of the same kind of
// data type (DAX's: a variant is none of the others).
// Columns of model tables match by lineage, or by a relationship between them (NATURALINNERJOIN(
// Product, Category) joins on the CategoryKey their relationship links).
function joinColumns(l, r, what, model = null) {
  const on = [];
  const related = (a, b) => model?.relationships.some(x => (x.from === a && x.to === b) || (x.from === b && x.to === a));
  l.cols.forEach((a, i) => {
    let j = r.cols.findIndex(b => (a.lineage ? b.lineage === a.lineage : !b.lineage && lc(b.name) === lc(a.name)));
    if (j < 0 && a.lineage) j = r.cols.findIndex(b => b.lineage && related(a.lineage, b.lineage));
    if (j < 0) return;
    const [ka, kb] = [a, r.cols[j]].map(kindOf);
    if (ka && kb && ka !== kb) throw semantic(`${what}: the join column [${a.name}] has different data types on the two sides (${ka}, ${kb})`);
    on.push([i, j]);
  });
  if (!on.length) throw semantic(`${what}: the tables have no column to join on (the same lineage, or the same name and none)`);
  return on;
}

// A column's kind of data type as DAX has it; null for a column of blanks.
function kindOf(col) {
  const t = col.dax ?? col.t;
  return !t || t === 'blank' ? null : ir.isNum(t) ? 'number' : t === 'date' ? 'datetime' : t;
}

// NATURALINNERJOIN(left, right), NATURALLEFTOUTERJOIN: the pairs of rows equal on the
// columns they have in common, a blank matching a blank; the left's columns, then the right's
// others. The outer join keeps a left row that matches none, the right's columns blank.
function naturalJoin(outer) {
  return (c, args, env) => {
    const what = outer ? 'NATURALLEFTOUTERJOIN' : 'NATURALINNERJOIN';
    const left = c.table(args[0], env), right = c.table(args[1], env);
    const on = joinColumns(left, right, what, c.model);
    const rest = right.cols.map((_, j) => j).filter(j => !on.some(p => p[1] === j));
    return { k: 'join', left, right, on, rest, outer, cols: [...left.cols, ...rest.map(j => right.cols[j])], base: null };
  };
}

// SUBSTITUTEWITHINDEX(table, "name", indexTable, order...): the rows of table that match a
// row of indexTable on their common columns (as NATURALINNERJOIN matches them), those columns
// replaced, at the end, by the matching row's place in indexTable's order (ASC unless it
// says), from 0. Ties in the order are broken by indexTable's columns.
function substituteWithIndex(c, args, env) {
  const src = c.table(args[0], env);
  if (args[1]?.k !== 'str') throw semantic('SUBSTITUTEWITHINDEX(table, "name", indexTable, expression, [order], ...)');
  const idx = c.table(args[2], env), row = ir.rowOf(idx);
  const order = orderBy(c, args, 3, c.iter(env, row), false);
  const on = joinColumns(src, idx, 'SUBSTITUTEWITHINDEX');
  const rest = src.cols.map((_, i) => i).filter(i => !on.some(p => p[0] === i));
  return { k: 'subindex', src, idx, row, on, rest, order, cols: [...rest.map(i => src.cols[i]), { name: args[1].v, lineage: null, t: 'int' }], base: null };
}

// ADDMISSINGITEMS(showAll columns..., table, groupBy columns..., filter tables...): the rows
// of the table (a SUMMARIZECOLUMNS'), and a row for each combination of the showAll columns'
// values that no row of it has, its other columns blank. The values are those the filter
// context and the filter tables leave the columns, with the blank row: within one table the
// combinations it holds, across tables every one.
function addMissingItems(c, args, env) {
  let i = 0;
  const show = [];
  for (; i < args.length && args[i].k === 'col'; i++) show.push(c.modelColumn(args[i], env));
  if (i >= args.length) throw semantic('ADDMISSINGITEMS(showAll columns, table, groupBy columns)');
  const src = c.table(args[i++], env);
  const t = src.k === 'scan' || src.k === 'shared' ? src : { k: 'shared', src, cols: src.cols, base: src.base };
  const groupBy = [];
  for (; i < args.length; i++) {
    const a = args[i];
    if (a.k === 'call' && a.fn === 'ROLLUPADDISSUBTOTAL') throw semantic('ROLLUPADDISSUBTOTAL function can only be used in the SUMMARIZECOLUMNS function');
    if (a.k === 'call' && (a.fn === 'ROLLUPGROUP' || a.fn === 'ROLLUPISSUBTOTAL')) throw unsupported(`${a.fn} in ADDMISSINGITEMS`);
    if (a.k !== 'col') break;
    groupBy.push(c.modelColumn(a, env));
  }
  const ctx = i < args.length ? c.calculateCtx(args.slice(i), { ...env, rows: [] }) : env.ctx;
  if (!show.length) return t;
  const pos = show.map(col => {
    const p = t.cols.findIndex(x => x.lineage === col);
    if (p < 0 || !groupBy.includes(col)) throw semantic(`ADDMISSINGITEMS: '${col.table.name}'[${col.name}] is not a column the table groups by`);
    return p;
  });
  // The combinations: each table's, crossed.
  const byTable = new Map();
  for (const col of show) {
    if (!byTable.has(col.table)) byTable.set(col.table, []);
    byTable.get(col.table).push(col);
  }
  const parts = [...byTable].map(([tb, cols]) => ir.values(tb, ctx, cols, (x, y) => c.scan(x, y), blankOf(c, tb, 'VALUES')));
  const combos = parts.length === 1 ? parts[0] : { k: 'cross', srcs: parts, cols: parts.flatMap(p => p.cols), base: null };
  const at = show.map(col => [...byTable.values()].flat().indexOf(col));
  // Those no row of the table has.
  const crow = ir.rowOf(combos, 'table'), trow = ir.rowOf(t);
  const has = { k: 'insub', e: at.map(k => ir.col(crow, k)), src: ir.project(t, trow, pos.map(p => ir.itemOf(trow, keyRef(trow, t, p)))), t: 'bool', nn: true };
  const missing = ir.filter(combos, crow, ir.op('not', has));
  const mrow = ir.rowOf(missing, 'table');
  const added = ir.project(missing, mrow, t.cols.map((col, p) => {
    const k = pos.indexOf(p);
    return { name: col.name, expr: k >= 0 ? ir.col(mrow, at[k]) : ir.lit(null, col.t), lineage: col.lineage, t: col.t };
  }));
  return { k: 'union', srcs: [t, added], cols: t.cols, base: null };
}

// Two columns of one name in a table CROSSJOIN or GENERATE makes: DAX's error. A model column's name
// is itself (its table and name); a column the query names, its name.
function noDupes(fn, cols) {
  const seen = new Set();
  for (const x of cols) {
    const own = x.lineage && String(x.name).toLowerCase() === String(x.lineage.name).toLowerCase();
    const k = own ? x.lineage.id : `[${String(x.name).toLowerCase()}]`;
    if (seen.has(k)) throw semantic(`Function ${fn} does not allow two columns with the same name ${own ? `'${x.lineage.table.name}'[${x.lineage.name}]` : `[${x.name}]`}`);
    seen.add(k);
  }
}
function crossJoin(c, args, env) {
  const srcs = args.map(a => c.table(a, env));
  noDupes('CROSSJOIN', srcs.flatMap(s => s.cols));
  // Rows of one value each: one row of all of them; before other tables, a prefix of theirs.
  const ones = srcs.findIndex(s => !(s.k === 'onerow' && s.cols.every(x => x.lineage)));
  const head = ones < 0 ? srcs : srcs.slice(0, ones), rest = ones < 0 ? [] : srcs.slice(ones);
  if (head.length) {
    const vals = head.flatMap(s => s.vals), lineages = head.flatMap(s => s.cols.map(x => x.lineage));
    const cond = head.map(s => s.cond).reduce((a, b) => ir.op('and', a, b));
    if (!rest.length) return ir.oneRow(vals, cond, lineages);
    const tail = rest.length === 1 ? rest[0] : { k: 'cross', srcs: rest, cols: rest.flatMap(s => s.cols), base: null };
    return ir.prefix(vals, cond, lineages, tail);
  }
  return { k: 'cross', srcs, cols: srcs.flatMap(s => s.cols), base: null };
}

function setOp(k) {
  return (c, args, env) => {
    const srcs = args.map(a => c.table(a, env));
    const n = srcs[0].cols.length;
    // One value EXCEPT (or INTERSECT) a column: that value, if it is not (is) in the column.
    if (k !== 'union' && srcs[0].k === 'onerow' && srcs.slice(1).every(s => s.cols.length === n)) {
      let cond = srcs[0].cond;
      for (const s of srcs.slice(1)) {
        const hit = { k: 'insub', e: srcs[0].vals, src: s, t: 'bool', nn: true };
        cond = ir.op('and', cond, k === 'except' ? ir.op('not', hit) : hit);
      }
      return { ...srcs[0], cond };
    }
    // Values before a table, EXCEPT (or INTERSECT) a table: the rows of the table that, after
    // the values, are not (are) in it.
    if (k !== 'union' && srcs[0].k === 'prefix' && srcs.slice(1).every(s => s.cols.length === n)) {
      const p = srcs[0];
      let src = p.src;
      for (const s of srcs.slice(1)) {
        const row = ir.rowOf(src, 'table');
        const hit = { k: 'insub', e: [...p.vals, ...src.cols.map((_, i) => ir.col(row, i))], src: s, t: 'bool', nn: true };
        src = ir.filter(src, row, k === 'except' ? ir.op('not', hit) : hit);
      }
      return { ...p, src };
    }
    if (srcs.some(s => s.cols.length !== n)) throw semantic(`${k.toUpperCase()}: the tables have different numbers of columns`);
    // UNION keeps a column's lineage when every table agrees on it; the others the first's.
    // A column of numbers of several types is of the widest (UNION({1}, {2.5}) is decimal).
    const cols = srcs[0].cols.map((col, i) => ({ ...col,
      t: k === 'union' ? ir.columnType(srcs.map(s => s.cols[i].t)) : col.t,
      lineage: k !== 'union' || srcs.every(s => s.cols[i].lineage === col.lineage) ? col.lineage : null }));
    // A table whose column is of another type than the union's: converted, as DAX does (UNION(ROW("v",
    // 1), ROW("v", "a")) is text: "1"), in the plan, not left to an engine's own union.
    const conv = k !== 'union' ? srcs : srcs.map(s => {
      const bad = s.cols.some((c, i) => c.t !== cols[i].t && c.t !== 'blank' && cols[i].t === 'string');
      if (!bad) return s;
      const row = ir.rowOf(s, 'table');
      return ir.project(s, row, s.cols.map((c, i) => ({ name: c.name, lineage: c.lineage, t: cols[i].t === 'string' && c.t !== 'blank' ? 'string' : c.t,
        expr: c.t !== cols[i].t && c.t !== 'blank' && cols[i].t === 'string' ? ir.fn('cast', [ir.col(row, i), ir.lit('string', 'string')], 'string', { strict: true }) : ir.col(row, i) })));
    });
    return { k, srcs: conv, cols, base: k === 'union' ? null : srcs[0].base };
  };
}

function generate(outer) {
  return (c, args, env) => {
    const left = c.table(args[0], env), lrow = ir.rowOf(left);
    const right = c.table(args[1], c.iter(env, lrow));
    noDupes(outer ? 'GENERATEALL' : 'GENERATE', [...left.cols, ...right.cols]);
    return { k: 'generate', left, lrow, right, outer, cols: [...left.cols, ...right.cols], base: null };
  };
}

function rowFn(c, args, env) {
  const p = pairs(args, 0, 'ROW');
  return rowsTable(p.map(x => x[0]), [p.map(x => c.scalar(x[1], env))]);
}

function dataTable(c, args, env) {
  const data = args.at(-1);
  if (data?.k !== 'table') throw semantic('DATATABLE ends with the rows, { { ... } }');
  const names = [], types = [];
  for (let i = 0; i + 1 < args.length - 1; i += 2) { names.push(args[i].v); types.push(args[i + 1]); }
  // { { 1, "a" }, { 2, "b" } }: each inner { } is a row; each value of the type its column
  // declares (a DATETIME written as text, a DOUBLE as a whole number).
  const rows = data.rows.map(r => {
    const cells = r.length === 1 && r[0]?.k === 'table' ? r[0].rows.map(x => x[0]) : r;
    // A row left out ({ {1}, , {2} }): DAX's syntax error, not a row.
    if (!cells.length || cells.some(x => !x || x.k === 'empty')) throw semantic('DATATABLE: a row of its rows is empty');
    // A value for each column, no more and no fewer: DAX's error.
    if (cells.length !== names.length) throw semantic(`DATATABLE: a row of ${cells.length} value(s) in a table of ${names.length} column(s)`);
    return cells.map((x, i) => c.scalar(types[i] ? { k: 'call', fn: 'CONVERT', args: [x, types[i]] } : x, env));
  });
  return rowsTable(names, rows);
}

function series(c, args, env) {
  const start = c.scalar(args[0], env), end = c.scalar(args[1], env), step = args[2] ? c.scalar(args[2], env) : ir.lit(1);
  if (step.k === 'lit' && typeof step.v === 'number' && step.v <= 0) throw semantic('GenerateSeries function cannot have an IncrementValue less than or equal to zero');
  // Of dates: dates and times, the series of their serial numbers (a step of 0.5 is half a day).
  const isDate = x => x.t === 'datetime' || x.t === 'date';
  if (isDate(start) || isDate(end)) {
    const num = x => (isDate(x) ? ir.fn('date_serial', [x], 'double', { strict: true }) : x);
    const days = { k: 'series', start: num(start), end: num(end), step, cols: [{ name: 'Value', lineage: null, t: 'double' }], base: null };
    const row = ir.rowOf(days);
    return ir.project(days, row, [{ name: 'Value', expr: ir.fn('serial_date', [ir.col(row, 0)], 'datetime', { strict: true }), lineage: null, t: 'datetime' }]);
  }
  const t = [start, end, step].every(x => x.t === 'int') ? 'int' : 'double';
  return { k: 'series', start, end, step, cols: [{ name: 'Value', lineage: null, t }], base: null };
}
function calendar(c, args, env) {
  // The dates of the bounds, their times left out.
  const day = v => (v.k === 'lit' ? v : ir.fn('start_of', [v, ir.lit('day', 'string')], 'datetime', { strict: true }));
  const start = day(c.scalar(args[0], env)), end = day(c.scalar(args[1], env));
  if (start.k === 'lit' && end.k === 'lit' && start.v != null && end.v != null && String(start.v) > String(end.v)) throw semantic('The start date in Calendar function can not be later than the end date');
  return { k: 'series', start, end, step: ir.lit(1), cols: [{ name: 'Date', lineage: null, t: 'datetime' }], base: null };
}

function treatAs(c, args, env, ast) {
  const t = c.table(args[0], env);
  const cols = args.slice(1).map(a => c.modelColumn(a, env));
  if (cols.length !== t.cols.length) throw semantic(`TREATAS: the table has ${t.cols.length} column(s) and ${cols.length} are named`);
  // Its columns are those it is treated as, their names too (Power BI's: adv-tb-treatas-column-names,
  // a CROSSJOIN of two TREATAS of table constructors).
  const out = { ...t, cols: t.cols.map((x, i) => ({ ...x, name: cols[i].name, lineage: cols[i], named: false })), base: null };
  // As a filter, a value the columns do not hold selects nothing, so the rows are left as they are;
  // as a table its rows are those that exist in the columns.
  if (cols.some(x => x.table !== cols[0].table)) return out;
  const row = ir.rowOf(out), scan = c.scan(cols[0].table, new Ctx([], env.ctx.mods)), srow = ir.rowOf(scan);
  const same = cols.reduce((p, x, i) => ir.op('and', p, ir.op('eq', ir.col(srow, x), ir.col(row, i))), ir.TRUE);
  // (As a filter it is the table it restricts: tableFilter reads `whole`.)
  return { ...ir.filter(out, row, ir.exists(ir.filter(scan, srow, same))), whole: out };
}

// KEEPFILTERS(table) as an iterated table: its rows' values are added to the filters on their
// columns in context transition, not put in their place.
function keepFiltersTable(c, args, env) { const t = c.table(args[0], env); return t.k === 'scan' ? t : { ...t, keep: true }; }

function filters(c, args, env) { return filtersTable(c, c.modelColumn(args[0], env), env); }

// FIRSTNONBLANK(T[c], expr): the first value of the column for which expr is not blank. The
// column is its values in the filter context, the row contexts' turned into filters, as a time
// intelligence function's column is (CALCULATETABLE(DISTINCT(T[c])): Power BI's, by year in
// ADDCOLUMNS(VALUES('Date'[Year]), ...), is that year's); a table of one column
// (FILTER(ALL(T[c]), ...)) is those values, the column its lineage.
function nonBlank(fn) {
  return (c, args, env) => {
    let col, src;
    if (args[0].k === 'col') {
      col = c.modelColumn(args[0], env);
      src = ir.values(col.table, c.transition(env), [col], (tb, ctx) => c.scan(tb, ctx));
    } else {
      src = c.table(args[0], env);
      col = src.cols.length === 1 ? src.cols[0].lineage : null;
      if (!col) throw semantic(`${fn === 'min' ? 'FIRSTNONBLANK' : 'LASTNONBLANK'} takes a column, or a table of one column of the model`);
    }
    let row = ir.rowOf(src, 'table');
    let e = c.scalar(args[1], c.iter(env, row));
    // A search over a date key whose expression depends on the date, in a SUMMARIZE cluster:
    // the dates of all the summarized table's rows (wholeCluster). One that does not takes the
    // visible dates.
    if (args[0].k === 'col' && isDateKey(c.model, col) && ir.freeRows(e).has(row.id)) {
      const whole = wholeCluster(c, { k: 'call', fn: 'VALUES', args: [args[0]] }, args[1], 'any', env);
      if (whole) {
        src = ir.values(col.table, c.transition(whole), [col], (tb, ctx) => c.scan(tb, ctx));
        row = ir.rowOf(src, 'table');
        e = c.scalar(args[1], c.iter(whole, row));
      }
    }
    const kept = ir.filter(src, row, ir.op('not', ir.fn('isblank', [e], 'bool', { nn: true })));
    const krow = ir.rowOf(kept, 'table');
    const v = ir.agg(fn, kept, krow, ir.col(krow, 0), col.type);
    // No value for which expr is not blank: no row. The row of the value, kept where it is not
    // blank, so the value is computed once (a blank value of the column whose expr is not
    // blank is no row either).
    const one = { k: 'rows', rows: [[v]], cols: [{ name: col.name, lineage: col, t: col.type }], base: null };
    const r = ir.rowOf(one, 'table');
    return ir.filter(one, r, ir.op('not', ir.fn('isblank', [ir.col(r, 0)], 'bool', { nn: true })));
  };
}

// --- SUMMARIZECOLUMNS -------------------------------------------------------------------
// The groups: the combinations of the grouping columns' values the filters on their own
// tables keep (within one table, the combinations it holds; across tables, all of them; a
// filter argument on another table only makes expressions blank), and each expression
// evaluated with the group's values as filters. A group whose expressions are all blank is
// left out. With ROLLUPADDISSUBTOTAL, each level of subtotals is the same with fewer keys.
// Each ROLLUPADDISSUBTOTAL is an axis of its own (a matrix's rows, its columns): within one,
// the levels drop its columns from the last; across several, every level of one goes with
// every level of the others (a row total by each column, a column total by each row, the
// corner).
function summarizeColumns(c, args, env) {
  const plain = [], rolls = [], axes = [], keyCols = [], totals = [];
  let i = 0;
  for (; i < args.length; i++) {
    const a = args[i];
    if (a.k === 'col' && a.table && c.model.findColumn(a.table, a.name)) { const k = c.modelColumn(a, env); plain.push(k); keyCols.push(k); continue; }
    if (a.k === 'call' && a.fn === 'ROLLUPADDISSUBTOTAL') {
      const r = rollup(c, a.args, env);
      axes.push(r.map((_, n) => rolls.length + n));
      totals.push(r.total);
      rolls.push(...r);
      keyCols.push(...r.flatMap(x => x.cols));
      continue;
    }
    if (a.k === 'call' && a.fn === 'ROLLUPGROUP') { const ks = a.args.map(x => c.modelColumn(x, env)); plain.push(...ks); keyCols.push(...ks); continue; }
    break;
  }
  const filterArgs = [];
  for (; i < args.length && args[i].k !== 'str'; i++) filterArgs.push(args[i]);
  const exprs = pairs(args, i, 'SUMMARIZECOLUMNS');
  // A column added under the name of a column it groups by, whatever the case: Power BI's error
  // (adv-fe-cal-classic-openingbalance-date: "month" beside 'Date'[Month]).
  for (const [n] of exprs) {
    const k = keyCols.find(x => x.name.toLowerCase() === String(n).toLowerCase());
    if (k) throw semantic(`Function 'SUMMARIZECOLUMNS' cannot add column [${k.name}] since it already exists.`);
  }
  const given = filterArgs.length ? c.calculateCtx(filterArgs, { ...env, rows: [] }, true) : null;
  const ctx0 = given ? autoExist(c, given, env.ctx, []) : env.ctx;
  // Its groups are a shadow filter context on the columns it groups by: their values under
  // its filters on those columns, the filters on the columns of one table being one
  // (auto-exist). A filter on another column alone narrows the groups but not the shadow:
  // ALLSELECTED(Product[Product]) is every product under a filter on Product[Category]. With
  // a filter on Product[Product] as well, the two are one filter, and the shadow is the
  // products it keeps: the listed ones of that category. Those marked NONVISUAL filter the
  // groups and the expressions, but are not part of that shadow: it covers their columns
  // too, with the values the other filters leave them, so ALLSELECTED takes them off.
  const nonvisual = ctx0.filters.filter(f => f.nonvisual);
  // (Power BI: NONVISUAL is for the columns the query groups by, not by ROLLUPADDISSUBTOTAL:
  // adv-tb-sc-nonvisual-rollup-total.)
  if (nonvisual.some(f => f.cols.some(x => !plain.includes(x)))) throw semantic('NONVISUAL function cannot be applied on non group-by columns.');
  const shadowCols = new Set([...keyCols, ...nonvisual.flatMap(f => f.cols)]);
  const shadow = { cols: shadowCols, src: null,
    ctx: new Ctx(ctx0.filters.filter(f => !f.nonvisual), ctx0.mods).remove(x => !shadowCols.has(x)) };
  if (new Set(keyCols).size !== keyCols.length) throw semantic('SUMMARIZECOLUMNS groups by the same column twice');
  const keyRow = ir.newRow(keyCols.map(k => ({ name: k.name, lineage: k, t: k.type })), 'key');
  // The levels: how many of each axis' columns stay, the detail first.
  let depths = [[]];
  for (const ax of axes) depths = depths.flatMap(d => Array.from({ length: ax.length + 1 }, (_, n) => [...d, ax.length - n]));
  // Keys that are a calculation group's (its name or its ordinal), grouped by as they are (not
  // rolled up), the items its filters keep known now: each item is a level of its own, the key
  // that item's value, so the item applies as it is. Grouped by, every measure would be a CASE
  // on the item, nested once for each such group (crossed, megabytes of SQL).
  const splits = new Map();
  for (const k of plain) {
    const g = k.table.calcGroup;
    if (!g || (k !== g.column && k !== g.ordinal) || rolls.some(r => r.cols.includes(k))) continue;
    if (!splits.has(g)) {
      const sel = c.selection(g, { ...env, ctx: ctx0 });
      const items = sel.kind === 'none' ? g.items : sel.dynamic ? null : sel.items;
      // No item kept (a filter on a name no item has): no level to split into; unsplit, no rows.
      if (!items?.length) { splits.clear(); break; }
      splits.set(g, { items, keys: [] });
    }
    splits.get(g).keys.push(k);
  }
  // One group split is not always smaller: a measure that sets the group's filter itself is
  // one item whatever the key, and split, one copy for each. index.js compiles the query both
  // ways and keeps the smaller; crossed groups are split.
  if (splits.size === 1) {
    if (c.noSplit) splits.clear();
    else c.splitOne = true;
  }
  const itemValue = (g, it, k) => (k === g.ordinal ? it.ordinal : it.name);
  let picks = [[]];
  for (const [g, s] of splits) picks = picks.flatMap(p => s.items.map(it => [...p, { g, it, keys: s.keys }]));
  const levels = [], levelFilters = totals.some(t => t.length) || rolls.some(r => r.filters.length);
  for (const depth of depths) for (const pick of picks) {
    const kept = axes.flatMap((ax, n) => ax.slice(0, depth[n]));
    const on = new Set([...plain, ...kept.flatMap(r => rolls[r].cols)]);
    const fixed = new Map(pick.flatMap(p => p.keys.map(k => [k, itemValue(p.g, p.it, k)])));
    const active = keyCols.filter(k => on.has(k) && !fixed.has(k));
    // Each level's own keys join its filters' combinations (a subtotal's, without the keys it drops).
    const binds = active.map(k => ({ kind: 'bind', cols: [k], val: ir.col(keyRow, keyCols.indexOf(k)) }));
    let ctx = given && active.length ? autoExist(c, given, env.ctx, active, binds) : ctx0;
    for (const f of binds) ctx = ctx.add(f);
    for (const [k, v] of fixed) ctx = ctx.add({ kind: 'bind', cols: [k], val: ir.lit(v, k.type) });
    // The filters of ROLLUPADDISSUBTOTAL for this level: an axis' total's, or its last kept level's.
    // (After the last level: its detail rows'. On a column filtered already, a key, a filter
    // argument: CALCULATE's, the level's filter in its place, adv-tb-sc-rollup-total-filter-overlap.)
    const own = axes.flatMap((ax, n) => depth[n] === 0 ? totals[n] : rolls[ax[depth[n] - 1]].filters);
    if (own.length) ctx = c.calculateCtx(own, { ...env, ctx, rows: [] });
    // The level's own context (what an expression of it sees before any CALCULATE): RANKX over
    // ALL of one of its keys is a window over the level's groups (functions/aggregate.js).
    if (active.length) ctx.level = keyRow;
    const shadows = shadow.cols.size ? [...env.shadows, shadow] : env.shadows;
    // For an unrestricted hierarchy the subtotal can reuse the detail groups.
    // A sliced matrix retains its explicitly filtered aggregation context.
    const hierarchy = new Map();
    for (const [i, ax] of (given || ctx0.filters.length || levelFilters ? [] : axes).entries()) {
      if (depth[i] > 0 && depth[i] === ax.length - 1) {
        const children = rolls[ax[depth[i]]].cols;
        if (children.length === 1) for (const parent of rolls[ax[depth[i] - 1]].cols) hierarchy.set(parent, children[0]);
      }
    }
    const inner = { ...env, ctx, rows: [], grouped: new Set([...active, ...fixed.keys()]), hierarchy, shadows };
    const items = exprs.map(([name, x]) => {
      const ignore = x.k === 'call' && (x.fn === 'IGNORE' || x.fn === 'NONVISUAL') ;
      const expr = c.scalar(ignore ? x.args[0] : x, inner);
      return { name, expr, t: expr.t, ignore: x.k === 'call' && x.fn === 'IGNORE' };
    });
    const consts = new Map([...fixed].map(([k, v]) => [keyCols.indexOf(k), v]));
    levels.push({ active, flags: rolls.map((_, n) => !kept.includes(n)), items, ...(consts.size ? { consts } : {}) });
  }
  const cols = [...keyCols.map(k => ({ name: k.name, lineage: k, t: k.type })),
    ...rolls.map(r => ({ name: r.flag, lineage: null, t: 'bool' })),
    ...exprs.map(([name], n) => ({ name, lineage: null, t: levelType(levels.map(L => L.items[n].t)) }))];
  return { k: 'sc', keyRow, keyCols, rolls, levels, ctx0, outer: env.ctx.filters, cols, base: null };
}

// GROUPCROSSAPPLY(columns, filter tables, "name", expr, ...): SUMMARIZECOLUMNS without its
// auto-exist across filter tables. Where that cannot differ (each column grouped by and each
// filter table of a table of its own) it is SUMMARIZECOLUMNS; otherwise refused.
function groupCrossApply(c, args, env) {
  let i = 0;
  const keys = [];
  for (; i < args.length && args[i].k === 'col' && args[i].table && c.model.findColumn(args[i].table, args[i].name); i++) keys.push(c.modelColumn(args[i], env));
  const filters = [];
  for (; i < args.length && args[i].k !== 'str'; i++) filters.push(c.table(args[i], { ...env, rows: [] }));
  const own = t => (t.cols.every(x => x.lineage) ? new Set(t.cols.map(x => x.lineage.table)) : null);
  const tables = filters.map(own);
  if (new Set(keys.map(k => k.table)).size === keys.length && tables.every(t => t && t.size === 1)
    && new Set(tables.map(t => [...t][0])).size === tables.length) return summarizeColumns(c, args, env);
  // Else as DAX without auto-exist: each column's values under the filter tables on it alone,
  // crossed; each expression under every filter table (with the group's values); a group whose
  // expressions are all blank left out. (Power BI: adv-fn-groupcrossapply-filters-one-table.)
  const pairs = [];
  for (let j = i; j < args.length; j += 2) {
    if (args[j]?.k !== 'str' || !args[j + 1]) throw semantic('GROUPCROSSAPPLY(columns, filter tables, "name", expression, ...)');
    pairs.push([args[j].v, args[j + 1]]);
  }
  const fAsts = args.slice(keys.length, i);
  if (!keys.length || !pairs.length || pairs.some(([, x]) => x.k === 'call' && (x.fn === 'IGNORE' || x.fn === 'NONVISUAL')))
    throw unsupported('GROUPCROSSAPPLY with columns or filter tables of one table');
  const call = (fn, ...a) => ({ k: 'call', fn, args: a }), keep = f => call('KEEPFILTERS', f);
  const groups = keys.map((k, j) => {
    const own = fAsts.filter((_, m) => filters[m].cols.every(x => x.lineage === k));
    return own.length ? call('CALCULATETABLE', call('DISTINCT', args[j]), ...own.map(keep)) : call('DISTINCT', args[j]);
  });
  const added = call('ADDCOLUMNS', groups.length > 1 ? call('CROSSJOIN', ...groups) : groups[0],
    ...pairs.flatMap(([n, x]) => [{ k: 'str', v: n }, call('CALCULATE', x, ...fAsts.map(keep))]));
  const some = pairs.map(([n]) => ({ k: 'not', e: call('ISBLANK', { k: 'col', table: null, name: n }) })).reduce((l, r) => ({ k: 'bin', op: '||', l, r }));
  return c.table(call('FILTER', added, some), env);
}

// The type of a column the levels write: theirs, a blank level's none; numbers of several kinds a
// double (a calculation item's split: Current a whole number, YoY % a double).
function levelType(ts) {
  const known = [...new Set(ts.filter(t => t !== 'blank'))];
  if (known.length <= 1) return known[0] ?? ts[0];
  return known.every(ir.isNum) ? 'double' : 'variant';
}

// Auto-exist: the filters SUMMARIZECOLUMNS' arguments put on the columns of one table are
// one filter, the combinations of those columns the table holds under all of them. Removing
// one column's filter later (REMOVEFILTERS in a measure) leaves the others' columns to the
// values those combinations have: T[a] = "x" and T[b] IN {1, 2}, without the filter on a,
// is the values among 1 and 2 that b has in a row where a is "x". The columns it groups by
// on that table (keys) are part of the combinations, and each group binds its own values: so
// removing one filter leaves the others to the values they have with that group's key, not
// with any group's. That tie holds while one of the table's keys is still filtered: grouped by
// color and price under filters on class and color, removing the price leaves the classes of
// the group's color and price, removing both the classes under the filters alone (Power BI,
// context-auto-exist-remove-keys). So a group gets the combinations twice: under the filters,
// and with its key values (`binds`), that one marked with its keys (Ctx.remove drops it once
// no key of it is left).
function autoExist(c, ctx, outer, keys, binds = []) {
  const byTable = new Map();
  for (const f of ctx.filters) {
    if (outer.filters.includes(f) || (f.kind === 'rel' && f.base) || f.nonvisual) continue;
    const t = f.cols[0].table;
    if (f.cols.some(x => x.table !== t)) continue;
    if (!byTable.has(t)) byTable.set(t, []);
    byTable.get(t).push(f);
  }
  for (const [t, fs] of byTable) {
    if (fs.length < 2) continue;
    const cols = [...new Set([...fs.flatMap(f => f.cols), ...keys.filter(k => k.table === t)])];
    const own = binds.filter(f => f.cols[0].table === t);
    const combos = extra => ir.values(t, new Ctx([...fs, ...extra], ctx.mods), cols, (tb, x) => c.scan(tb, x), c.blankRowRels(t).length > 0);
    // keyOnly: the keys no filter of fs is on (there only to tie them to the filtered columns).
    const keyOnly = cols.filter(k => !fs.some(f => f.cols.includes(k)));
    ctx = new Ctx(ctx.filters.filter(f => !fs.includes(f)), ctx.mods).add({ kind: 'rel', cols, src: combos([]), idx: cols.map((_, i) => i), base: null, keyOnly });
    if (own.length) ctx = ctx.add({ kind: 'rel', cols, src: combos(own), idx: cols.map((_, i) => i), base: null, keys: own.map(f => f.cols[0]), keyOnly });
  }
  return ctx;
}

// ROLLUPADDISSUBTOTAL([total filter], col | ROLLUPGROUP(cols), "flag", [level filter], ...)
// -> [{ cols, flag, filters }], with `total` the filters before the first column. A filter
// before the first column is the grand total's only; one after a level's name, that level's
// subtotals only (the rows where it is the last kept: Power BI, adv-tb-sc-rollup-grouplevel-filter);
// after the last level's name, the detail rows' (adv-tb-sc-rollup-lastlevel-filter).
function rollup(c, args, env) {
  const out = [];
  const isLevel = a => a.k === 'col' || (a.k === 'call' && a.fn === 'ROLLUPGROUP');
  let i = 0;
  const total = [];
  while (i < args.length && !isLevel(args[i])) total.push(args[i++]);
  while (i < args.length) {
    const a = args[i];
    let cols;
    if (a.k === 'call' && a.fn === 'ROLLUPGROUP') cols = a.args.map(x => c.modelColumn(x, env));
    else cols = [c.modelColumn(a, env)];
    if (args[i + 1]?.k !== 'str') throw semantic('ROLLUPADDISSUBTOTAL(column, "name", ...)');
    const level = { cols, flag: args[i + 1].v, filters: [] };
    out.push(level);
    i += 2;
    while (i < args.length && !isLevel(args[i])) level.filters.push(args[i++]);
  }
  if (!out.length) throw semantic('ROLLUPADDISSUBTOTAL(column, "name", ...)');
  out.total = total;
  return out;
}

// --- modifiers --------------------------------------------------------------------------

// ALL(...) and REMOVEFILTERS(...) as filter arguments: remove filters.
function removeMod(c, args, env) {
  if (!args.length || args.every(a => a.k === 'empty')) return { kind: 'remove', all: true };
  const tables = [], cols = new Set();
  for (const a of args) {
    if (isModelTableName(c, a, env)) tables.push(c.model.table(a.name));
    else cols.add(c.modelColumn(a, env));
  }
  return { kind: 'remove', drop: ctx => {
    const hit = new Set(cols);
    for (const t of tables) for (const x of c.expandedColumns(t, ctx)) hit.add(x);
    return x => hit.has(x);
  } };
}
// ALLNOBLANKROW(...) as a filter argument: ALL's removal, and the table's rows (or the
// columns' values) without its blank row as a filter, so the rows that belong to the blank
// row (a sale of an unknown product) are left out.
function allNoBlankRowMod(c, args, env, ast) {
  const remove = removeMod(c, args, env);
  if (!args.length || args.every(a => a.k === 'empty')) return remove;
  const t = isModelTableName(c, args[0], env) ? c.model.table(args[0].name) : c.modelColumn(args[0], env).table;
  if (!c.blankRowRels(t).length) return remove;
  const filters = [c.tableFilter(all(c, args, env, ast), env.ctx)].flat().filter(Boolean);
  return [remove, ...filters.map(filter => ({ kind: 'filter', filter, keep: false }))];
}
function allExceptMod(c, args, env) {
  if (!isModelTableName(c, args[0], env)) throw semantic('ALLEXCEPT(table, column, ...)');
  const t = c.model.table(args[0].name), keep = new Set(args.slice(1).map(a => c.modelColumn(a, env)));
  return { kind: 'remove', drop: ctx => { const exp = c.expandedColumns(t, ctx); return x => exp.has(x) && !keep.has(x); } };
}
function allSelectedMod(c, args, env) {
  if (!args.length) return { kind: 'selected', cols: null, clear: false };
  const tables = args.every(a => isModelTableName(c, a, env));
  const cols = new Set(args.flatMap(a => isModelTableName(c, a, env) ? [...c.expandedColumns(c.model.table(a.name), env.ctx)] : [c.modelColumn(a, env)]));
  // Columns no shadow covers keep their filters (Power BI: under CALCULATETABLE(..., Product[Color]
  // = "Red") with no iterator, ALLSELECTED(Product[Color]) leaves Red, and a calculation group's
  // item: adv-ctx-allselected-column-outer-calculatetable, adv-ctx-calcgroup-allselected-items).
  return { kind: 'selected', cols, clear: false };
}
function useRelationship(c, args, env) {
  const a = c.modelColumn(args[0], env), b = c.modelColumn(args[1], env);
  const rel = c.model.relationshipOf(a, b);
  if (!rel) throw semantic(`USERELATIONSHIP: no relationship between '${a.table.name}'[${a.name}] and '${b.table.name}'[${b.name}]`);
  return { kind: 'mods', change: mods => {
    for (const r of c.model.relationships) {
      const sameTables = new Set([r.from.table, r.to.table]);
      if (r !== rel && sameTables.has(rel.from.table) && sameTables.has(rel.to.table)) mods.active.set(r.name, false);
    }
    mods.active.set(rel.name, true);
  } };
}
function crossFilter(c, args, env) {
  const a = c.modelColumn(args[0], env), b = c.modelColumn(args[1], env);
  const rel = c.model.relationshipOf(a, b);
  if (!rel) throw semantic(`CROSSFILTER: no relationship between '${a.table.name}'[${a.name}] and '${b.table.name}'[${b.name}]`);
  // The direction by name, or by its number: 0 None, 1 OneWay, 2 Both, 3 OneWay_RightFiltersLeft,
  // 4 OneWay_LeftFiltersRight (as Power BI reads them).
  const d = args[2]?.k === 'name' ? args[2].name.toUpperCase()
    : args[2]?.k === 'num' ? ['NONE', 'ONEWAY', 'BOTH', 'ONEWAY_RIGHTFILTERSLEFT', 'ONEWAY_LEFTFILTERSRIGHT'][Number(args[2].v)] : null;
  // Left is the first column: LeftFiltersRight is the usual way when it is the one side.
  const leftIsOne = rel.to === a;
  const cross = { NONE: 'none', BOTH: 'both', ONEWAY: 'single',
    ONEWAY_LEFTFILTERSRIGHT: leftIsOne ? 'single' : 'reverse', ONEWAY_RIGHTFILTERSLEFT: leftIsOne ? 'reverse' : 'single' }[d];
  if (!cross) throw semantic('CROSSFILTER(column, column, None | OneWay | Both | OneWay_LeftFiltersRight | OneWay_RightFiltersLeft)');
  // As DAX: a one-to-one relationship filters both ways or not at all, and the many side of a
  // many-to-one one never filters the one side alone.
  const manyMany = rel.fromCard === 'many' && rel.toCard === 'many';
  if (rel.fromCard === 'one' && rel.toCard === 'one' && cross !== 'none' && cross !== 'both') throw semantic('CROSSFILTER: a one-to-one relationship takes no one-way direction');
  if (!manyMany && cross === 'reverse') throw semantic('CROSSFILTER cannot make only the many side of a many-to-one relationship filter the one side');
  return { kind: 'mods', change: mods => mods.cross.set(rel.name, cross) };
}

// TABLEOF(column or measure): the table the column lives in, or the measure's home table, as
// its name is: its rows under the filter context.
export function tableOfRef(c, a, what) {
  if (a?.k !== 'col') throw semantic(`${what} takes a column or a measure`);
  const m = !a.table || !c.model.findColumn(a.table, a.name) ? c.model.measure(a.name) : null;
  return m ? m.table : c.model.column(a.table, a.name).table;
}
function tableOf(c, args, env) {
  if (args.length !== 1) throw semantic('TABLEOF takes a column or a measure');
  return c.scan(tableOfRef(c, args[0], 'TABLEOF'), env.ctx);
}
// DETAILROWS([measure]): the measure's detail rows expression evaluated as the measure is (its
// filter context, the row context turned into filters), or without one, the rows of its home
// table there.
function detailRows(c, args, env) {
  if (args.length !== 1 || args[0]?.k !== 'col' || (args[0].table && c.model.findColumn(args[0].table, args[0].name)))
    throw semantic('DETAILROWS takes a measure');
  const m = c.measureNamed(args[0].name, env);
  if (!m) throw semantic(`DETAILROWS: there is no measure [${args[0].name}]`);
  const ctx = c.transition(env);
  if (m.detailRows == null) return c.scan(m.table, ctx);
  m.detailRowsAst ??= parseExpression(m.detailRows);
  return c.table(m.detailRowsAst, { ...env, ctx, rows: [], vars: new Map(), modelExpr: true });
}

// COLUMNSTATISTICS(): a row for each column of each table the model holds itself, its values'
// least and greatest, how many distinct ones it holds (a blank one of them), and a text's
// greatest length, and one for the table's RowNumber column. A Direct Lake model lists its
// calculated tables and calculation groups alone, not the lake's tables (Power BI: Fields, Scale
// and Time Calc of contoso, 10 rows: adv-fn-columnstatistics-direct-lake-rows); an Import model
// lists them all. The RowNumber row's statistics are blank here.
function columnStatistics(c, args, env) {
  if (args.length) throw semantic('COLUMNSTATISTICS takes no argument');
  // As Power BI: under a filter (adv-fn-columnstatistics-in-filter), its error.
  if (env.ctx.filters.length) throw semantic('COLUMNSTATISTICS() cannot be used with a filter context.');
  const str = v => `"${String(v).replace(/"/g, '""')}"`;
  const rows = [];
  for (const t of c.model.tables.values()) {
    if (!t.calc && !t.calcGroup && c.options.semantics !== 'import') continue;
    for (const col of t.columns) {
      const ref = `'${t.name.replace(/'/g, "''")}'[${col.name.replace(/]/g, ']]')}]`, all = x => `CALCULATE(${x}, REMOVEFILTERS())`;
      const len = col.type === 'string' ? all(`MAXX(VALUES(${ref}), LEN(${ref}))`) : 'BLANK()';
      rows.push([str(t.name), str(col.name), all(`MIN(${ref})`), all(`MAX(${ref})`), all(`DISTINCTCOUNT(${ref})`), len]);
    }
    rows.push([str(t.name), str('RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61'), 'BLANK()', 'BLANK()', 'BLANK()', 'BLANK()']);
  }
  if (!rows.length) return rowsTable(['Table Name', 'Column Name', 'Min', 'Max', 'Cardinality', 'Max Length'], []);
  const names = ['Table Name', 'Column Name', 'Min', 'Max', 'Cardinality', 'Max Length'];
  const e = { ...env, rows: [], vars: new Map() };
  const values = rows.map(r => r.map(x => c.scalar(parseExpression(x), e)));
  // Min and Max of columns of several types: each its own value, a number a number and a text a
  // text (Power BI: a whole number column's Min is 1, not "1"), where the engine has a variant.
  for (const i of [2, 3]) {
    const ts = new Set(values.map(r => r[i].t).filter(t => t !== 'blank'));
    if (ts.size > 1) for (const r of values) r[i] = r[i].t === 'variant' ? r[i] : ir.fn('dax_variant', [r[i]], 'variant', { strict: true });
  }
  return rowsTable(names, values);
}

export const table = {
  TABLEOF: tableOf, DETAILROWS: detailRows, COLUMNSTATISTICS: columnStatistics,
  ALL: all, ALLNOBLANKROW: all, ALLEXCEPT: allExcept, ALLSELECTED: allSelected, ALLCROSSFILTERED: all,
  VALUES: valuesFn, DISTINCT: valuesFn, CALCULATETABLE: calculateTable, RELATEDTABLE: relatedTable,
  FILTER: filterFn, ADDCOLUMNS: addColumns, SELECTCOLUMNS: selectColumns, SUMMARIZE: summarize, GROUPBY: groupBy,
  CURRENTGROUP: currentGroup, SUMMARIZECOLUMNS: summarizeColumns, GROUPCROSSAPPLY: groupCrossApply, TOPN: topN, SAMPLE: sample, SAMPLEAXISWITHLOCALMINMAX: sampleAxis, CROSSJOIN: crossJoin,
  UNION: setOp('union'), INTERSECT: setOp('intersect'), EXCEPT: setOp('except'),
  GENERATE: generate(false), GENERATEALL: generate(true), ROW: rowFn, DATATABLE: dataTable,
  GENERATESERIES: series, CALENDAR: calendar, TREATAS: treatAs, KEEPFILTERS: keepFiltersTable, FILTERS: filters,
  FIRSTNONBLANK: nonBlank('min'), LASTNONBLANK: nonBlank('max'),
  TOPNSKIP: topNSkip, NATURALINNERJOIN: naturalJoin(false), NATURALLEFTOUTERJOIN: naturalJoin(true),
  SUBSTITUTEWITHINDEX: substituteWithIndex, ADDMISSINGITEMS: addMissingItems,
};

export const modifiers = {
  ALL: removeMod, ALLNOBLANKROW: allNoBlankRowMod, REMOVEFILTERS: removeMod, ALLCROSSFILTERED: removeMod,
  ALLEXCEPT: allExceptMod, ALLSELECTED: allSelectedMod,
  USERELATIONSHIP: useRelationship, CROSSFILTER: crossFilter,
};

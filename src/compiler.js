// DAX tree -> intermediate form (ir.js), with DAX's evaluation rules.
//
// The compiler walks an expression with an environment `env`:
//   ctx      the filter context (context.js)
//   rows     the row contexts, outermost first: RowRefs of the tables being iterated
//   vars     variables in scope: name -> { ast, env, scalar?, table? }, compiled when used
//   grouped  the columns SUMMARIZECOLUMNS groups by here (ISINSCOPE)
//   shadows  the shadow filter contexts, innermost last: each iterator's (and SUMMARIZECOLUMNS')
//            columns with the values it iterates them over, which ALLSELECTED restores
//   stack    the measures being expanded (a measure cannot name itself)
//   cg       inside a calculation item: { measure, applied } (SELECTEDMEASURE)
//   cgApplied  the calculation items already applied to the measure being expanded
// What DAX does at run time, the compiler does with these at compile time: CALCULATE builds a
// new ctx (its filter arguments evaluated in the outer one, then context transition, then
// ALL and the other modifiers, then the filters, each replacing what the context said about
// its columns unless it is KEEPFILTERS); a measure is its expression under CALCULATE; an
// aggregate is a scan of its table under the ctx of where it stands.
import { parseExpression, parseQuery } from './parser.js';
import { DaxError, semantic, unsupported } from './errors.js';
import { Ctx, EMPTY_CTX, narrow } from './context.js';
import { isDateKey, Model } from './model.js';
import * as ir from './ir.js';
import { dateLit, rowsTable } from './ir.js';
import { SCALAR, SQL_SCALAR, TABLE, MODIFIERS, minArgs, maxArgs } from './functions/index.js';
import { visualTable } from './functions/visual.js';
import { paddedOf, LOAD_TEXT } from './passes/trim.js';

const lc = s => String(s).toLowerCase();
// A column a table function named Table[Column] (ir.qualifiedName), named so.
const isNamed = (colName, table, name) => {
  const q = ir.qualifiedName(colName);
  return !!q && lc(q.table) === lc(table) && lc(q.name) === lc(name);
};

// A function the compiler has none of that DAX itself refuses where the query names it: Power
// BI's rule (a SEMANTIC error), not a query that does not work yet. Null when it is no such name.
const VISUAL_ONLY = new Set(['LOOKUP', 'LOOKUPWITHTOTALS', 'RANGE']);
function refused(c, fn, env) {
  if (fn === 'IGNORE' || fn === 'ROLLUPADDISSUBTOTAL') return semantic(`${fn} function can only be used in the SUMMARIZECOLUMNS function`);
  // (As ADDMISSINGITEMS' showAll column, say: contoso adv-fn-rollupissubtotal.)
  if (fn === 'ROLLUPISSUBTOTAL') return semantic('ROLLUPISSUBTOTAL function can only be used on groupBy_ColumnName parameters of the ADDMISSINGITEMS function');
  if (VISUAL_ONLY.has(fn) && !env?.visual) return semantic(`${fn} can only be used in the expression of a visual calculation`);
  if (fn === 'EXTERNALMEASURE') return semantic("Cannot find data source in function 'EXTERNALMEASURE': the model reads no remote model");
  const level = c.model.def?.compatibilityLevel;
  if ((fn === 'TEXTCONTAINS' || fn === 'TEXTSIMILARITY') && level != null && level < 1708)
    return semantic(`Full-text search functions (TEXTCONTAINS, TEXTSIMILARITY) require model compatibility level 1708 or higher. The current model compatibility level is ${level}`);
  // (Every INFO function Power BI has is a table of functions/info.js.)
  if (fn.startsWith('INFO.')) return semantic(`Failed to resolve name '${fn}'. It is not a valid table, variable, or function name`);
  return null;
}

export class Compiler {
  constructor(model, options = {}) {
    this.model = model;
    this.options = options;
  }
  // Whether the dialect writes a DAX function past the common plan: its dax_* function, or a
  // plan it has been checked on (Dialect.daxFns); DuckDB, every one.
  writes(name) { return !!this.options.duckdbSemantics || !!this.options.daxFns?.has(name); }

  // A DAX query (its text, or its tree: a SELECT over the model builds the tree itself) ->
  // [{ table, order, define }] one per EVALUATE, handed to `then` (which writes the SQL) while
  // the query's DEFINE COLUMNs are columns of their tables.
  query(src, then = statements => statements) {
    const q = typeof src === 'string' ? parseQuery(src) : src;
    const model = this.model.fork(this.hidden), c = new Compiler(model, this.options);
    // SUMMARIZECOLUMNS by one calculation group's column: split into a level for each item
    // (splitOne, table.js), or not (noSplit); index.js keeps the smaller.
    c.noSplit = this.noSplit;
    c.functions = new Map();
    this.splitOne = false;
    const queryVars = new Map(), queryTables = new Map(), queryCols = [], queryDefs = [], addedTables = [];
    const env0 = c.env({ vars: queryVars, queryTables, queryVarsTop: queryVars });
    // A table WITH VISUAL SHAPE and the COLUMNs defined on it are a visual calculation's.
    const visuals = new Map(q.defines.filter(d => d.kind === 'table' && d.shape).map(d => [lc(d.name), []]));
    for (const d of q.defines) if (d.kind === 'column' && visuals.has(lc(d.table))) visuals.get(lc(d.table)).push(d);
    try {
      for (let d of q.defines) {
        if (d.kind === 'column' && visuals.has(lc(d.table))) continue;
        if (d.kind === 'table' && d.shape) d = { ...d, e: { k: 'visualtable', input: d.e, shape: d.shape, columns: visuals.get(lc(d.name)), pos: d.pos } };
        if (d.kind === 'measure') {
          const table = model.table(d.table);
          // A query measure of a model measure's name replaces it for the query's expressions;
          // the model's own measures keep the model's (Power BI's answers).
          const prev = model.measures.get(lc(d.name));
          model.measures.set(lc(d.name), { name: d.name, table, text: null, ast: d.e, query: true, original: prev && !prev.query ? prev : prev?.original ?? null });
        } else if (d.kind === 'function') {
          const name = d.name.toUpperCase();
          if (c.functions.has(name) || SCALAR.has(name) || TABLE.has(name)) throw semantic(`function ${name} is already defined`);
          c.functions.set(name, d);
        } else if (d.kind === 'var') keepFiltersVar(d), queryVars.set(lc(d.name), { ast: d.e, env: { ...env0, vars: new Map(queryVars) } });
        else if (d.kind === 'table' && d.e.k === 'visualtable') queryTables.set(lc(d.name), { ast: d.e, env: { ...env0, vars: new Map(queryVars) } });
        // A table the query defines is a table of the model for the query: its columns columns
        // a filter or a group is on (SUMMARIZECOLUMNS(Bands[Band], ...)), its rows filtered.
        else if (d.kind === 'table') queryDefs.push([d, new Map(queryVars)]);
        else if (d.kind === 'column') queryCols.push([model.addQueryColumn(model.table(d.table), d.name), d]);
        else throw unsupported(`DEFINE ${d.kind.toUpperCase()}`);
      }
      for (const [d, vars] of queryDefs) addedTables.push(model.addQueryTable(d.name, c.table(d.e, { ...env0, vars })));
      // A column defined in the query is a calculated column: its expression on a row of its
      // table, in an empty filter context. Unlike the model's, it is computed with the query,
      // so under its row-level security (lower.js).
      for (const [col, d] of queryCols) {
        const row = ir.newRow(col.table.columns.map(x => ({ name: x.name, lineage: x, t: x.type })), 'scan', { base: col.table });
        let expr;
        // A column that is a measure's reference alone has no type of its own: Power BI refuses it
        // (adv-ctx-define-column-transition; [m] * 1, or CALCULATE([m]), is one).
        if (d.e.k === 'col' && !d.e.table && model.measures.has(lc(d.e.name)) && !col.table.columns.some(x => x !== col && lc(x.name) === lc(d.e.name)))
          throw semantic(`The Variant data type was set on column: '${col.name}'. Columns do not support the Variant data type.`);
        try { expr = c.scalar(d.e, { ...env0, rows: [row] }); } catch (e) {
          if (e instanceof DaxError) e.message = `column '${col.table.name}'[${col.name}]: ${e.message}`;
          throw e;
        }
        Object.assign(col.query, { row, expr });
        col.type = expr.t ?? 'variant';
      }
      const evs = c.evaluates(q, env0);
      this.splitOne = c.splitOne;
      return then(evs);
    } finally {
      model.dropQueryColumns(queryCols.map(([col]) => col));
      model.dropQueryTables(addedTables);
    }
  }

  evaluates(q, env0) {
    const c = this;
    return q.evaluates.map(ev => {
      let table = c.table(ev.e, env0);
      // A model column object-level security hides, or an internal one, is not a column of the
      // result (EVALUATE of its table: the other columns).
      const unseen = x => x.lineage && (x.lineage.internal || c.model.isHidden(x.lineage));
      if (table.cols.some(unseen)) {
        const r = ir.rowOf(table, 'table');
        table = ir.project(table, r, table.cols.map((x, i) => [x, i]).filter(([x]) => !unseen(x)).map(([, i]) => ir.itemOf(r, i)));
      }
      // A column of numbers of either kind (ir.kindOf, `varies`): its kind a hidden last column,
      // ordered by after it (Power BI: a fixed decimal 4350 after a decimal number 4350, descending:
      // contoso topn-blank-max-order-by).
      const width = table.cols.length, items = table.k === 'project' ? table.items : [];
      const kinds = ev.order.length && !ev.start.length ? items.map((it, i) => (it.expr.kinds && it.expr.varies ? i : -1)).filter(i => i >= 0) : [];
      if (kinds.length) table = ir.project(table.src, table.row, [...items, ...kinds.map(i => ({ name: `\u0000kind${i}`, expr: items[i].expr.kinds, t: 'int' }))], table.keep);
      const row = ir.rowOf(table, 'table'), at = new Map(kinds.map((i, j) => [width - items.length + i, width + j]));
      const order = ev.order.flatMap(o => {
        const expr = c.scalar(o.e, { ...env0, rows: [row], orderBy: true });
        return [{ expr, desc: o.desc }, ...(expr.k === 'col' && expr.row === row && at.has(expr.ref) ? [{ expr: ir.col(row, at.get(expr.ref)), desc: o.desc }] : [])];
      });
      // START AT: constants (or parameters), one per ORDER BY column from the first.
      const start = ev.start.map(v => {
        const x = c.scalar(v, env0);
        if (x.k !== 'lit') throw semantic('START AT takes constants or parameters');
        return x;
      });
      return { table, row, order, start, ...(kinds.length ? { width } : {}) };
    });
  }

  // One expression (a measure, say) in an empty filter context.
  expression(src, { table: asTable = false } = {}) {
    const ast = typeof src === 'string' ? parseExpression(src) : src;
    return asTable ? this.table(ast, this.env()) : this.scalar(ast, this.env());
  }

  env(o = {}) {
    return { ctx: EMPTY_CTX, rows: [], vars: new Map(), grouped: new Set(), shadows: [], stack: [], queryTables: new Map(), ...o };
  }

  // --- what a name is ------------------------------------------------------------------

  isTable(ast, env) {
    switch (ast.k) {
      case 'call': return TABLE.has(ast.fn);
      case 'name': {
        const v = env.vars.get(lc(ast.name));
        if (v) return this.isTable(v.ast, v.env);
        return env.queryTables.has(lc(ast.name)) || this.model.hasTable(ast.name);
      }
      case 'table': case 'visualtable': case 'ir': return true;
      case 'var': return this.isTable(ast.body, this.withVars(ast.defs, env));
      default: return false;
    }
  }

  // A column of a row context, innermost first: Table[Column], or [Column] by name.
  rowColumn(env, table, name) {
    for (let i = env.rows.length - 1; i >= 0; i--) {
      const row = env.rows[i];
      if (row.kind === 'virtual' && table) {
        const c = this.model.findColumn(table, name);
        if (!c) continue;
        if (!row.cols.some(x => x.lineage === c)) {
          if (!row.open) continue;
          if (row.cols.length && row.cols[0].lineage.table !== c.table)
            throw semantic(`a CALCULATE filter can name the columns of one table only ('${row.cols[0].lineage.table.name}', '${c.table.name}')`);
          row.cols.push({ name: c.name, lineage: c, t: c.type });
        }
        return ir.col(row, c);
      }
      const idx = row.cols.findIndex(x => table
        ? x.lineage && lc(x.lineage.table.name) === lc(table) && lc(x.lineage.name) === lc(name) || isNamed(x.name, table, name)
        : lc(x.name) === lc(name));
      if (idx >= 0) return (row.kind === 'scan' || row.kind === 'virtual') && row.cols[idx].lineage ? ir.col(row, row.cols[idx].lineage) : ir.col(row, idx);
    }
    return null;
  }

  // A column of a row context that names a model column object-level security hides (iterating
  // its table's rows): no name, as in a row context of a table that lacks it.
  visible(x, table, name) {
    const col = typeof x.ref === 'object' ? x.ref : x.row?.cols?.[x.ref]?.lineage;
    if (col && this.model.isHidden(col)) throw semantic(`Column '${col.name}' in table '${table ?? col.table.name}' cannot be found or may not be used in this expression`);
    return x;
  }

  // [Name]: a column of the row (a renamed or added one first), else a measure.
  ref(ast, env) {
    const x = this.refOf(ast, env);
    // A True/False filter of CALCULATE is a predicate on model columns of one table: it cannot
    // read a column of an outer row context by its name (an iterator's [Value]).
    const b = env.boolFilter;
    if (b && x.k === 'col' && x.row !== b && env.rows.indexOf(x.row) < env.rows.indexOf(b))
      throw semantic(`column [${ast.name}] cannot be used in a True/False filter of CALCULATE, which names model columns only`);
    return x;
  }
  // What [Name] or Table[Name] stands for here.
  refOf(ast, env) {
    const { table, name } = ast;
    if (table) {
      const t = env.vars.get(lc(table)) || env.queryTables.get(lc(table));
      const m = this.measureNamed(name, env);
      if (!t && m && !this.model.findColumn(table, name)) return this.measureRef(m, env);
      const c = this.rowColumn(env, t ? null : table, name) ?? (t ? this.rowColumn(env, table, name) : null);
      if (c) return this.visible(c, table, name);
      if (!t && !this.model.findColumn(table, name)) throw semantic(`the model has no column or measure '${table}'[${name}]`);
      throw semantic(`a single value for column '${table}'[${name}] cannot be determined here: there is no row context on '${table}'`);
    }
    for (let i = env.rows.length - 1; i >= 0; i--) {
      const row = env.rows[i];
      const idx = row.cols.findIndex(x => lc(x.name) === lc(name) && (!x.lineage || lc(x.lineage.name) !== lc(name)));
      if (idx >= 0) return ir.col(row, idx);
    }
    // A model column of a row context before a measure of its name (Power BI: in
    // CONCATENATEX(ALL(Metric[Metric]), [Metric]) [Metric] is the column, though a measure is
    // named so too: adv-fe-fp-metric-rankx-values).
    const c = this.rowColumn(env, null, name);
    if (c) return this.visible(c, null, name);
    const m = this.measureNamed(name, env);
    if (m) return this.measureRef(m, env);
    throw semantic(`there is no column or measure [${name}] here`);
  }

  // The measure a name is here: in a model measure's or calculation item's expression, the
  // model's, not a query measure that replaces it.
  measureNamed(name, env) {
    const m = this.model.measure(name);
    return m?.query && m.original && env.modelExpr ? m.original : m;
  }

  // [Measure]: its expression under CALCULATE, through the calculation groups the filter
  // context selects an item of. Its DAX type is the measure's declared one (`decl`), which
  // can be wider than the expression's written inline: a MAXX of text is a variant measure.
  measureRef(m, env) {
    if (env.stack.includes(m)) throw semantic(`measure [${m.name}] refers to itself`);
    if (env.boolFilter) throw semantic(`a True/False filter of CALCULATE cannot use a measure ([${m.name}]): it has to be FILTER over a table`);
    const ctx = this.transition(env);
    // The columns of a table of values iterated (ADDCOLUMNS(VALUES(T[c]), ...)): grouped by in
    // the measure, as its context transition makes them (ISINSCOPE: Power BI's answers).
    const iterated = env.rows.filter(r => r.kind !== 'scan').flatMap(r => r.cols.map(c => c.lineage).filter(Boolean));
    const grouped = iterated.length ? new Set([...(env.grouped ?? []), ...iterated]) : env.grouped;
    let x = this.applyGroups(m, { ...env, ctx, rows: [], cg: null, grouped }, 0);
    if (x.branchArithmetic) x = { ...x, branchArithmetic: false }; // a measure has its declared result type
    // In a model with calculation groups a measure's value is a variant, of its own value's type
    // row by row: an IF or SWITCH of it, a sum with it, keeps that (ir.readsMeasure). Without
    // them, a measure is of its one type, as an expression written in the query (Power BI:
    // IF(SUM(..) > 0, [Sales Amount], 0.5) / 7 is rounded in contoso, not in tpcds: probes
    // fixed-format).
    if (this.model.calcGroups.length) x = { ...x, measure: true };
    // A measure that is a text compares with a number as a value of either kind (Power BI: patterns
    // [Visual Level Label] > 10, blind20261207x47744742458-0086; a text written in the query is its error).
    if (x.t === 'string' && !x.decl && !x.calculationItem) return { ...x, decl: 'variant', dax: 'variant' };
    return x.decl ? { ...x, dax: x.decl } : x;
  }
  measureBody(m, env) {
    if (m.window) throw semantic(`windowed metric '${m.name}' requires a SQL GROUP BY query`);
    m.ast ??= parse(m.text, `measure [${m.name}]`);
    return this.scalar(m.ast, { ...env, cg: null, vars: m.query ? (env.queryVarsTop ?? new Map()) : new Map(), stack: [...env.stack, m], modelExpr: !m.query });
  }

  // --- calculation groups --------------------------------------------------------------
  // The groups apply from the highest precedence: the item a group's filter selects replaces
  // the measure, SELECTEDMEASURE() in it being the measure with the groups after it applied.
  // An item applied once is not applied again in the same expansion (SELECTEDMEASURE() under
  // the same selection is the measure); another item of the same group is (sideways
  // recursion). A selection known at compile time keeps one item; one that varies (a group
  // by the group's column) is a CASE on SELECTEDVALUE of it.
  applyGroups(m, env, from) {
    const groups = this.model.calcGroups;
    for (let i = from; i < groups.length; i++) {
      const r = this.applyGroup(m, env, groups[i], i);
      if (r) return r;
    }
    return this.measureBody(m, env);
  }

  applyGroup(m, env, g, i) {
    const applied = env.cgApplied ?? new Set();
    const next = () => this.applyGroups(m, env, i + 1);
    const item = it => (applied.has(it) ? next() : this.applyItem(m, env, it, applied));
    // The group's expression for no selection, or for several (or none) selected: parsed once.
    const special = (text, key) => {
      const it = (g.special ??= {})[key] ??= { name: key, text, ast: null };
      return applied.has(it) ? next() : this.applyItem(m, env, it, applied);
    };
    const sel = this.selection(g, env);
    if (sel.kind === 'none') return g.noSelection ? special(g.noSelection, `${g.table.name}:none`) : null;
    if (!sel.dynamic) {
      if (sel.items.length === 1) return item(sel.items[0]);
      return g.multipleOrEmpty ? special(g.multipleOrEmpty, `${g.table.name}:multiple`) : null;
    }
    // The name selected: the group's column under the filters that select (itemFilters), not
    // under an ordinal filter the name filter left in the context.
    const own = itemFilters(g, env.ctx), others = groupFilters(g, env.ctx).filter(f => !own.includes(f));
    const sctx = others.length ? new Ctx(env.ctx.filters.filter(f => !others.includes(f)), env.ctx.mods) : env.ctx;
    const src = this.scan(g.table, sctx), row = ir.rowOf(src), value = ir.col(row, g.column);
    const name = ir.kase([[ir.agg('hasone', src, row, value, 'bool'), ir.agg('min', src, row, value, 'string')]], ir.BLANK, 'string');
    // In the branch of an item, the selection is that item while the filters on the group
    // stay the same ones.
    const w = sel.items.map(it => {
      const known = new Map(env.cgKnown ?? []).set(g, { item: it, filters: own });
      return [ir.op('eqs', name, ir.lit(it.name, 'string')), this.withKnown(env, known, () => item(it))];
    });
    return ir.kase(w, g.multipleOrEmpty ? special(g.multipleOrEmpty, `${g.table.name}:multiple`) : next());
  }

  // Compiles `f` with the selections known in a branch (env.cgKnown), passed on through the
  // environments made under it.
  withKnown(env, known, f) {
    const was = this._known;
    this._known = known;
    try { return f(); } finally { this._known = was; }
  }

  // The item applied: in its expression, a measure it names directly is not given the same
  // item again (DAX ignores the second application), only the items not yet applied.
  applyItem(m, env, it, applied) {
    it.ast ??= parse(it.text, `calculation item ${it.name}`);
    const now = new Set([...applied, it]);
    const value = this.scalar(it.ast, { ...env, vars: new Map(), cg: { measure: m, applied: now }, cgApplied: now, modelExpr: true });
    return { ...value, calculationItem: true };
  }

  // What the filter context selects of a calculation group: { kind: 'none' } when nothing
  // filters it, else { items, dynamic }: the items the filters known at compile time allow,
  // and whether some filter is only known at run time. The item applied is the one the
  // filters on the group's name select (itemFilters); with `rows`, the items are instead the
  // rows the group's table holds under all its filters (VALUES of its column).
  selection(g, env, rows = false) {
    const own = itemFilters(g, env.ctx);
    const filters = rows ? groupFilters(g, env.ctx) : own;
    if (!filters.length) return { kind: 'none' };
    let items = g.items, dynamic = false, rest = filters;
    const known = this._known?.get(g);
    if (known && known.filters.length === own.length && known.filters.every((f, i) => f === own[i])) {
      items = [known.item];
      rest = filters.filter(f => !own.includes(f));
    }
    for (const f of rest) {
      const r = this.filterItems(g, f, items);
      items = r.items;
      if (r.dynamic) dynamic = true;
    }
    return { kind: 'items', items, dynamic };
  }

  // What one filter on a group's columns keeps of `items`: { items, dynamic }, dynamic when
  // which of them it keeps is only known at run time (items is then those it may keep: a
  // row of the group's own rows or of a table of constants, say, so that the CASE has a
  // branch for those only).
  filterItems(g, f, items) {
    const value = itemValue(g);
    const within = (r, dynamic) => (r ? { items: items.filter(it => r.items.includes(it)), dynamic: dynamic || !r.exact } : { items, dynamic: true });
    if (f.kind === 'bind') {
      if (f.val.k === 'lit' && !f.guard) return { items: items.filter(it => sameValue(value(it, f.cols[0]), f.val.v)), dynamic: false };
      // A row of a table (an iteration, a context transition): the items that table holds.
      const v = f.val;
      const r = v.k === 'col' && v.row.src ? this.itemsOfTable(g, v.row.src, colIndex(v), f.cols[0]) : null;
      return within(r, !(r && r.exact && r.items.length === 1));
    }
    if (f.kind === 'pred') {
      try {
        return { items: items.filter(it => constValue(f.pred, x => (x.row === f.row ? value(it, colOf(x)) : DYNAMIC)) === true), dynamic: false };
      } catch (e) { if (e !== DYNAMIC) throw e; }
      // T[c] = a column of another row: the values that row's table holds.
      const p = f.pred;
      if (p.k === 'op' && (p.op === 'eq' || p.op === 'eqs')) {
        const [a, b] = p.a[0].k === 'col' && p.a[0].row === f.row ? p.a : [p.a[1], p.a[0]];
        if (a.k === 'col' && a.row === f.row && b.k === 'col' && b.row !== f.row && b.row.src) {
          const r = this.itemsOfTable(g, b.row.src, colIndex(b), colOf(a));
          return within(r, !(r && r.exact && r.items.length === 1));
        }
      }
      return { items, dynamic: true };
    }
    // A table: the items its rows can hold, on each of the group's columns it names.
    let r = { items: g.items, exact: true }, seen = 0;
    for (let j = 0; j < f.cols.length; j++) {
      const c = f.cols[j];
      if (c !== g.column && c !== g.ordinal) continue;
      const i = f.idx ? f.idx[j] : f.src.cols.findIndex(x => x.lineage === c);
      const t = i >= 0 ? this.itemsOfTable(g, f.src, i, c) : null;
      if (!t) return { items, dynamic: true };
      r = { items: r.items.filter(it => t.items.includes(it)), exact: r.exact && t.exact && ++seen === 1 };
    }
    return within(r, false);
  }

  // The items of group g the rows of table `src` stand for, its column i holding the group's
  // column `col` (the name or the ordinal): { items, exact } (exact: those, not a few more),
  // or null when the compiler cannot tell.
  itemsOfTable(g, src, i, col) {
    const value = itemValue(g);
    const sctx = valuesCtx(src);
    if (sctx && src.cols[i]?.lineage === col) {
      const sel = this.selection(g, { ctx: sctx }, true);
      return sel.kind === 'none' ? { items: g.items, exact: true } : { items: sel.items, exact: !sel.dynamic };
    }
    switch (src.k) {
      case 'distinct': case 'shared': return this.itemsOfTable(g, src.src, i, col);
      case 'project': {
        if (src.keep && i < src.src.cols.length) return this.itemsOfTable(g, src.src, i, col);
        const e = src.items[src.keep ? i - src.src.cols.length : i]?.expr;
        return e?.k === 'col' && e.row === src.row ? this.itemsOfTable(g, src.src, colIndex(e), col) : null;
      }
      case 'filter': {
        const inner = this.itemsOfTable(g, src.src, i, col) ?? { items: g.items, exact: false };
        let exact = inner.exact;
        const items = inner.items.filter(it => {
          try { return constValue(src.pred, x => (x.row === src.row && colIndex(x) === i ? value(it, col) : DYNAMIC)) === true; } catch (e) {
            if (e !== DYNAMIC) throw e;
            exact = false;
            return true;
          }
        });
        return { items, exact };
      }
      case 'rows':
        if (!src.rows.every(r => r[i]?.k === 'lit')) return null;
        return { items: g.items.filter(it => src.rows.some(r => sameValue(value(it, col), r[i].v))), exact: true };
      case 'onerow':
        if (src.vals[i]?.k !== 'lit') return null;
        return { items: g.items.filter(it => sameValue(value(it, col), src.vals[i].v)), exact: src.cond.k === 'lit' && src.cond.v === true };
      // A column of a crossjoin is a column of one of its tables.
      case 'cross': {
        let at = i;
        for (const part of src.srcs) {
          if (at < part.cols.length) return this.itemsOfTable(g, part, at, col);
          at -= part.cols.length;
        }
        return null;
      }
      case 'union': {
        const parts = src.srcs.map(s => this.itemsOfTable(g, s, i, col));
        if (parts.some(p => !p)) return null;
        return { items: g.items.filter(it => parts.some(p => p.items.includes(it))), exact: parts.every(p => p.exact) };
      }
    }
    return null;
  }

  // SELECTEDMEASURE(): the measure, as a measure reference (context transition), with the
  // groups applied that are not yet. Outside a calculation item, blank (Power BI: a measure
  // MEASURE Sales[Self] = SELECTEDMEASURE() is blank in ROW).
  selectedMeasure(env) {
    if (!env.cg) return ir.BLANK;
    const ctx = this.transition(env);
    return this.applyGroups(env.cg.measure, { ...env, ctx, rows: [], cg: null, cgApplied: env.cg.applied }, 0);
  }

  // A query parameter (@name), from options.params.
  param(name) {
    const params = this.options.params ?? {};
    const key = Object.keys(params).find(k => lc(k) === lc(name));
    if (key === undefined) throw semantic(`the query parameter @${name} has no value (options.params)`);
    const v = params[key];
    if (v === null || v === undefined) return ir.BLANK;
    if (v instanceof Date) return dateLit(v.toISOString().slice(0, 19).replace('T', ' ').replace(' 00:00:00', ''));
    if (typeof v === 'number') return ir.lit(v, Number.isInteger(v) ? 'int' : 'double');
    if (typeof v === 'boolean') return ir.lit(v, 'bool');
    return ir.lit(String(v), 'string');
  }

  // A parameter marker of SQL over the model ($1, $name): a value the engine binds when it runs
  // the SQL, of its CAST's type, else `t`, the type of what it is compared with.
  marker(ast, t = null) {
    const type = ast.type ? MARKER_TYPES[ast.type] : t;
    if (!MARKER_TYPES_OK.has(type)) {
      throw semantic(`the parameter ${ast.v}: its type is not known here (write CAST(${ast.v} AS type), or compare it with a column)`);
    }
    return ir.param(ast.v, type);
  }

  // An iterator's row context. The iteration is also a shadow filter context on the columns it
  // iterates (those with a lineage): their values as iterated, what ALLSELECTED restores.
  // A value a sort compares (TOPN's order, RANKX's): of a text column read cut (the column holds
  // a value past LOAD_TEXT: the trailingSpaces option), Power BI's error at a cut value
  // (adv-fe-data-long-text-topn-all, -sort-and-rank).
  cutText(x) {
    if (x.k !== 'col' || x.t !== 'string') return false;
    const m = typeof x.ref === 'number' ? x.row.cols[x.ref]?.lineage : x.ref;
    this.padded ??= paddedOf(this.options) ?? (() => false);
    return !!m && this.padded(m);
  }
  pageError() { return ir.fn('error', [ir.lit('Memory error: While attempting to store a string, a string was found that was larger than the page size selected. The operation cannot be completed.', 'string')], 'blank'); }
  isCut(x) { return ir.op('ge', ir.fn('len', [x], 'int'), ir.lit(LOAD_TEXT)); }
  sortGuard(x) { return this.cutText(x) ? ir.kase([[this.isCut(x), this.pageError()]], x, 'string') : x; }
  iter(env, row) {
    const cols = new Set(row.cols.map(c => c.lineage).filter(Boolean));
    const shadows = cols.size && row.src ? [...env.shadows, { cols, src: row.src, ctx: env.ctx, row }] : env.shadows;
    return { ...env, rows: [...env.rows, row], shadows };
  }

  // The relationships that give a table DAX's blank row: it is the one side of a relationship
  // whose other side may hold keys it lacks (model.oneSides).
  blankRowRels(table) {
    if (this.options.assumeIntegrity) return [];
    return this.model.blankCapable(table) ? this.model.oneSides(table) : [];
  }

  // Context transition: each row context becomes filters on its columns.
  transition(env, ctx = env.ctx) {
    for (const row of env.rows) ctx = this.transitionRow(ctx, row);
    return ctx;
  }
  transitionRow(ctx, row) {
    if (row.kind === 'scan' && row.base) {
      // A row of a model table: a filter on each of its columns, replacing the table's. With a
      // key, the key's says which row on its own; the others are `implied` by it, written only
      // when something removes the key's (ALLEXCEPT, REMOVEFILTERS of the key).
      const t = row.base;
      ctx = ctx.remove(c => c.table === t);
      const key0 = t.key && !t.key.expr;
      const cols = t.columns.filter(c => !c.expr || (key0 && !c.query));
      const key = t.key && !t.key.expr ? { kind: 'bind', cols: [t.key], val: ir.col(row, t.key) } : null;
      if (key) ctx = ctx.add(key);
      for (const c of cols) if (!key || c !== t.key) ctx = ctx.add({ kind: 'bind', cols: [c], val: ir.col(row, c), implied: key });
      // The row is of its expanded table: the one-side rows it reaches (the dimension row its
      // foreign key names, or the unknown member) are as much its row as its own columns.
      for (const [name] of this.model.expand(t, this.model.state(ctx.mods))) {
        const o = this.model.table(name);
        if (o === t) continue;
        ctx = ctx.remove(c => c.table === o);
        // (via: the row they come from, which ALLSELECTED putting back its iteration takes off.)
        const ok = o.key && !o.key.expr ? { kind: 'bind', cols: [o.key], val: ir.col(row, o.key), via: row } : null;
        if (ok) ctx = ctx.add(ok);
        for (const c of o.columns) if (!c.expr && (!ok || c !== o.key)) ctx = ctx.add({ kind: 'bind', cols: [c], val: ir.col(row, c), implied: ok, via: row });
      }
      return ctx;
    }
    // Each column's value replaces the filters on it; a date table's date, like a filter
    // argument on it, replaces the filters on the rest of that table too.
    row.open = false;
    const cols = new Map(row.cols.map((c, i) => [c.lineage, i]).filter(([l]) => l));
    const dates = new Set([...cols.keys()].filter(l => isDateKey(this.model, l)).map(l => l.table));
    if (!row.src?.keep) ctx = ctx.remove(x => cols.has(x) || dates.has(x.table));
    for (const [l, i] of cols) ctx = ctx.add({ kind: 'bind', cols: [l], val: ir.col(row, row.kind === 'virtual' ? l : i) });
    return ctx;
  }

  // --- scalars ---------------------------------------------------------------------------

  scalar(ast, env) {
    switch (ast.k) {
      case 'num': return /[.eE]/.test(ast.v) ? ir.lit(Number(ast.v), 'double') : ir.lit(wholeOf(ast.v), 'int');
      case 'str': return ir.lit(ast.v, 'string');
      case 'bool': return ir.lit(ast.v, 'bool');
      case 'date': return dateLit(ast.v);
      case 'param': return this.param(ast.name);
      case 'marker': return this.marker(ast);
      case 'col': return this.ref(ast, env);
      case 'name': {
        const v = env.vars.get(lc(ast.name));
        if (v) return this.varValue(v, ast.name, env);
        if (this.isTable(ast, env)) return this.single(this.table(ast, env));
        throw semantic(`there is no variable ${ast.name}`);
      }
      case 'var': return this.scalar(ast.body, this.withVars(ast.defs, env));
      // A column of a visual calculation's (functions/visual.js).
      case 'visual': return this.scalar(ast.e, { ...env, visual: ast });
      case 'neg': return ir.op('neg', this.scalar(ast.e, env));
      case 'not': return ir.op('not', this.scalar(ast.e, env));
      case 'bin': {
        const o = BINOPS[ast.op];
        // A parameter compared with a value: of its type.
        if (COMPARE.has(o) && (isMarker(ast.l) || isMarker(ast.r))) {
          if (isMarker(ast.l) && isMarker(ast.r)) throw semantic(`${ast.l.v} ${ast.op} ${ast.r.v}: a parameter's type is not known here (write CAST(${ast.l.v} AS type))`);
          if (isMarker(ast.l)) { const r = this.scalar(ast.r, env); return ir.op(o, this.marker(ast.l, r.t), r); }
          const l = this.scalar(ast.l, env);
          return ir.op(o, l, this.marker(ast.r, l.t));
        }
        const l = this.scalar(ast.l, env);
        // && and || on a constant do not look at the other side.
        if (o === 'and' && l.k === 'lit' && l.v === false) return ir.FALSE;
        if (o === 'or' && l.k === 'lit' && l.v === true) return ir.TRUE;
        const r = this.scalar(ast.r, env);
        // A MAXX or MINX of a text is a value of either kind: compared with a number as one (a text
        // above every number); written in the query, not with a number that is no whole one or
        // decimal (Power BI: MAXX(…) > 1E300 is its comparison error, [measure of it] > 1E300 true).
        const open = (x, y) => x.dax === 'variant' || (x.decl === 'variant' && y.t !== 'double');
        if (COMPARE.has(o) && ([l, r].some(x => x.calculationItem || x.t === 'variant') || open(l, r) || open(r, l)))
          return ir.compareVariant(o, l, r);
        if ((o === 'mul' || o === 'div') && (l.branchArithmetic || r.branchArithmetic)) return ir.branchArithmetic(o, l, r);
        const date = t => t === 'date' || t === 'datetime';
        // (daxDates: the dialects that write date_serial and serial_date: DuckDB and T-SQL.)
        if (this.options.daxDates && o === 'sub' && date(l.t) && date(r.t)) {
          return ir.fn('serial_date', [ir.op(o, l, r)], 'datetime');
        }
        if (this.options.daxDates && ['mul', 'div', 'pow'].includes(o) && (date(l.t) || date(r.t))) {
          const number = v => date(v.t) ? ir.fn('date_serial', [v], 'double') : v;
          return ir.op(o, number(l), number(r));
        }
        return ir.op(o, l, r);
      }
      case 'in': return this.inOp(ast, env);
      case 'call': {
        const x = this.call(ast, env);
        return ast.fn === 'IF' && x.k === 'case' && x.t === 'double'
          && [...x.w.map(([, v]) => v), x.e].some(v => v.t === 'decimal')
          && [...x.w.map(([, v]) => v), x.e].some(v => ir.readsMeasure(v)) ? { ...x, branchArithmetic: true } : x;
      }
      case 'table': return this.single(this.table(ast, env));
      case 'empty': return ir.BLANK;
      case 'row': throw semantic('a row (a, b) is only valid left of IN');
    }
    throw semantic(`unexpected ${ast.k}`);
  }

  call(ast, env) {
    const udf = this.functions?.get(ast.fn);
    if (udf) {
      if (ast.args.length !== udf.params.length) throw semantic(`${ast.fn} expects ${udf.params.length} arguments`);
      const active = env.activeFunctions ?? [];
      const vars = new Map(env.queryVarsTop), refs = new Map();
      for (const [i, p] of udf.params.entries()) {
        const arg = ast.args[i];
        // EXPR (and a reference): the argument as written, evaluated where the parameter is used,
        // in the context there, its names the caller's. TABLE: a table, as a VAR of one.
        if (p.type === 'ANYREF' || p.type.endsWith('REF')) { refs.set(lc(p.name), arg); continue; }
        if (p.mode === 'EXPR') { vars.set(lc(p.name), { ast: arg, env, lazy: true }); continue; }
        if (p.type === 'TABLE') {
          if (!this.isTable(arg, env)) throw semantic(`${ast.fn}: ${p.name} requires a table`);
          vars.set(lc(p.name), { ast: arg, env });
          continue;
        }
        if (this.isTable(arg, env)) throw semantic(`${ast.fn}: ${p.name} requires a scalar`);
        let value = this.scalar(arg, env);
        const type = { INT64: 'int', DOUBLE: 'double', DECIMAL: 'decimal', BOOLEAN: 'bool', STRING: 'string', DATETIME: 'datetime' }[p.type]
          ?? (p.type === 'NUMERIC' && !ir.isNum(value.t) ? 'double' : null);
        if (type && type !== value.t) value = ir.fn('cast', [value, ir.lit(type, 'string')], type, { strict: true });
        vars.set(lc(p.name), { ast: arg, env, scalar: value });
      }
      if (active.includes(ast.fn)) throw semantic(`recursive function ${ast.fn}`);
      // A reference (ANYREF, COLUMNREF, ...) is the name it is given, written in the body in its place.
      const body = refs.size ? substitute(udf.e, refs) : udf.e;
      return this.scalar(body, { ...env, vars, activeFunctions: [...active, ast.fn] });
    }
    // CURRENTGROUP() is the table of one of GROUPBY's aggregations only.
    if (ast.args?.[0]?.k === 'call' && ast.args[0].fn === 'CURRENTGROUP' && !GROUPBY_AGGREGATES.has(ast.fn))
      throw semantic(`GROUPBY's expressions aggregate CURRENTGROUP() with ${[...GROUPBY_AGGREGATES].join(', ')}, not ${ast.fn}`);
    const f = SCALAR.get(ast.fn) ?? SQL_SCALAR.get(ast.fn);
    if (f) { enough(ast); return f(this, ast.args, env, ast); }
    if (TABLE.has(ast.fn)) return this.single(this.table(ast, env));
    if (MODIFIERS.has(ast.fn)) throw semantic(`${ast.fn} can only be a filter argument of CALCULATE or CALCULATETABLE`);
    throw refused(this, ast.fn, env) ?? unsupported(`function ${ast.fn}`);
  }

  // A table where a value is expected: its one value (blank when it has no row).
  single(t) {
    if (t.cols.length !== 1) throw semantic(`a table of ${t.cols.length} columns cannot be a value`);
    const row = ir.rowOf(t);
    return ir.agg('single', t, row, ir.col(row, row.kind === 'scan' && t.cols[0].lineage ? t.cols[0].lineage : 0), t.cols[0].t);
  }

  inOp(ast, env) {
    const left = ast.e.k === 'row' ? ast.e.items.map(x => this.scalar(x, env)) : [this.scalar(ast.e, env)];
    if (ast.set.k === 'table' && ast.set.rows.every(r => r.length === left.length)) {
      // x IN { 1, 2 }: compared with ==, so a blank matches only a blank. A parameter in the
      // list is of the type of the value it is compared with.
      const rows = ast.set.rows.map(r => r.map((x, i) => (isMarker(x) ? this.marker(x, left[i]?.t) : this.scalar(x, env))));
      if (!rows.length) throw semantic('IN {}: a table constructor needs a value for each column');
      if (left.length === 1) return ir.op('in', left[0], ...rows.map(r => r[0]));
      return rows.map(r => r.map((v, i) => ir.op('eqs', left[i], v)).reduce((a, b) => ir.op('and', a, b)))
        .reduce((a, b) => ir.op('or', a, b));
    }
    const t = this.table(ast.set, env);
    if (t.cols.length !== left.length) throw semantic(`IN compares ${left.length} value(s) with a table of ${t.cols.length} column(s)`);
    return { k: 'insub', e: left, src: t, t: 'bool', nn: true };
  }

  withVars(defs, env) {
    const vars = new Map(env.vars);
    let e = { ...env, vars };
    for (const d of defs) {
      keepFiltersVar(d);
      vars.set(lc(d.name), { ast: d.e, env: { ...e, vars: new Map(vars) } });
    }
    return e;
  }

  // A variable is compiled the first time it is named, where it was defined.
  varValue(v, name, env) {
    if (v.lazy) return this.scalar(v.ast, { ...env, vars: v.env.vars });
    if (this.isTable(v.ast, v.env)) {
      const t = this.varTable(v);
      return this.single(t);
    }
    if (!v.scalar) {
      if (v.busy) throw semantic(`variable ${name} refers to itself`);
      v.busy = true;
      try { v.scalar = this.scalar(v.ast, v.env); } finally { v.busy = false; }
      if (ir.heavy(v.scalar)) v.scalar = { ...v.scalar, shared: true };
    }
    return v.scalar;
  }
  varTable(v) {
    if (!v.table) {
      const t = this.table(v.ast, v.env);
      // A scan, or a value as a table, is cheap to write where it is used; anything else is
      // written once when nothing outside it varies.
      v.table = t.k === 'scan' || t.k === 'onerow' || t.k === 'prefix' ? t : { k: 'shared', src: t, cols: t.cols, base: t.base, ...(t.whole ? { whole: { k: 'shared', src: t.whole, cols: t.whole.cols, base: t.whole.base } } : {}) };
    }
    return v.table;
  }

  // --- tables ----------------------------------------------------------------------------

  table(ast, env) {
    switch (ast.k) {
      case 'name': {
        const v = env.vars.get(lc(ast.name));
        if (v) {
          if (!this.isTable(v.ast, v.env)) throw semantic(`variable ${ast.name} is a value, not a table`);
          if (v.lazy) return this.table(v.ast, { ...env, vars: v.env.vars });
          return this.varTable(v);
        }
        const qt = env.queryTables.get(lc(ast.name));
        if (qt) return this.varTable(qt);
        // A table object-level security hides is no name (Model.fork).
        if (this.model.isHidden !== Model.prototype.isHidden && !this.model.hasTable(ast.name))
          throw semantic(`Failed to resolve name '${ast.name}'. It is not a valid table, variable, or function name`);
        return this.scan(this.model.table(ast.name), env.ctx);
      }
      case 'var': return this.table(ast.body, this.withVars(ast.defs, env));
      case 'visualtable': return visualTable(this, ast, env);
      case 'ir': return ast.ir;
      case 'call': {
        const f = TABLE.get(ast.fn);
        if (!f) {
          if (SCALAR.has(ast.fn)) throw semantic(`${ast.fn} returns a value, not a table`);
          if (MODIFIERS.has(ast.fn)) throw semantic(`${ast.fn} can only be a filter argument of CALCULATE`);
          throw refused(this, ast.fn, env) ?? unsupported(`function ${ast.fn}`);
        }
        enough(ast);
        return f(this, ast.args, env, ast);
      }
      case 'table': {
        // { 1, 2 } is a column "Value"; { (1, "a") } columns Value1, Value2.
        const rows = ast.rows.map(r => r.map(x => this.scalar(x, env)));
        const n = rows[0]?.length ?? 1;
        if (rows.some(r => r.length !== n)) throw semantic('the rows of a table constructor have different lengths');
        const names = n === 1 ? ['Value'] : Array.from({ length: n }, (_, i) => `Value${i + 1}`);
        return rowsTable(names, rows);
      }
      case 'col': throw semantic(`'${ast.table ?? ''}'[${ast.name}] is a column; a table is expected (VALUES(${ast.table ?? ''}[${ast.name}])?)`);
    }
    throw semantic(`a ${ast.k} is not a table`);
  }

  scan(table, ctx) { return ir.scan(table, ctx); }

  // A column argument (SUM(T[c]), VALUES(T[c])): the model column.
  modelColumn(ast, env, what = 'a column') {
    if (ast.k !== 'col' || !ast.table) {
      if (ast.k === 'col') {
        // [c] in a row context of a model table, or a column with that name in one table.
        const c = this.rowColumn(env, null, ast.name);
        if (c && typeof c.ref === 'object') return c.ref;
      }
      throw semantic(`${what} like Table[Column] is expected`);
    }
    const v = env.vars.get(lc(ast.table));
    if (v) throw unsupported(`a column of table variable ${ast.table} here`);
    return this.model.column(ast.table, ast.name);
  }

  // --- CALCULATE -------------------------------------------------------------------------

  // The filter context CALCULATE(_, args) evaluates its expression in.
  // `nonvisual`: the arguments are SUMMARIZECOLUMNS', where NONVISUAL can mark a filter.
  // `given`: filters already evaluated, as filter arguments before `args` (a balance function's
  // dates).
  calculateCtx(args, env, nonvisual = false, given = []) {
    // 1. The filter arguments, in the context outside.
    const actions = [...given.map(filter => ({ kind: 'filter', filter, keep: false })),
      ...args.filter(a => a.k !== 'empty').flatMap(a => this.filterArg(a, env, false, nonvisual))];
    // 2. Context transition.
    let ctx = this.transition(env);
    // 3. The modifiers: relationships first, then what is removed.
    for (const a of actions) if (a.kind === 'mods') ctx = ctx.withMods(a.change);
    // What CALCULATE clears of the context outside (removed, or replaced by a filter not kept):
    // a column grouped by is in scope no more there (ISINSCOPE).
    const drops = [];
    for (const a of actions) {
      if (a.kind === 'remove') {
        const drop = a.all ? () => true : a.drop(ctx);
        drops.push(drop);
        ctx = a.all ? ctx.removeAll() : ctx.remove(drop);
      } else if (a.kind === 'selected') ctx = this.allSelected(ctx, env, a.cols, a.clear);
    }
    // 4. The filters: each replaces what the context says about its columns, unless kept.
    const filters = actions.filter(a => a.kind === 'filter');
    const replaced = new Set();
    for (const { filter: f, keep } of filters) {
      if (keep) continue;
      for (const c of f.cols) {
        replaced.add(c);
        // A filter on a date table's date removes the filters on the rest of that table. One
        // on a calculation group's name does not remove the one on its ordinal: grouped by
        // both, the row's ordinal stays, and the item applied follows the name (selection).
        // A calendar's dates clear what the calendar says (f.clears), not the whole table.
        if (!f.clears && isDateKey(this.model, c)) for (const x of c.table.columns) replaced.add(x);
      }
      if (f.clears) for (const x of f.clears) replaced.add(x);
    }
    if (replaced.size) ctx = ctx.remove(c => replaced.has(c));
    for (const { filter: f } of filters) ctx = ctx.add(f);
    ctx.cleared = c => replaced.has(c) || drops.some(d => d(c));
    return ctx;
  }

  // The columns grouped by that are still in scope in ctx, which calculateCtx made: those it
  // cleared are not.
  scopeIn(grouped, ctx) {
    if (!ctx.cleared || !grouped.size) return grouped;
    const kept = new Set([...grouped].filter(c => !ctx.cleared(c)));
    return kept.size === grouped.size ? grouped : kept;
  }

  // One filter argument -> actions: { kind:'filter', filter, keep } | { kind:'remove', drop } |
  // { kind:'mods', change } | { kind:'selected', cols }.
  filterArg(ast, env, keep, nonvisual = false) {
    if (ast.k === 'call') {
      if (ast.fn === 'KEEPFILTERS') return this.filterArg(ast.args[0], env, true);
      // NONVISUAL(filter) in SUMMARIZECOLUMNS: a filter like the others, marked so that the
      // shadow filter context of its groups (what ALLSELECTED puts back) leaves it out.
      if (ast.fn === 'NONVISUAL') {
        if (!nonvisual) throw semantic('NONVISUAL can only mark a filter of SUMMARIZECOLUMNS');
        if (ast.args.length !== 1) throw semantic('NONVISUAL(filter)');
        return this.filterArg(ast.args[0], env, keep).map(a => {
          if (a.kind !== 'filter') throw semantic('NONVISUAL takes a filter, not a modifier');
          return { ...a, filter: { ...a.filter, nonvisual: true } };
        });
      }
      const m = MODIFIERS.get(ast.fn);
      if (m) { enough(ast); return [m(this, ast.args, env, ast)].flat(); }
    }
    if (this.isTable(ast, env)) {
      const prev = this.asFilter;
      this.asFilter = ast;
      let f;
      try { f = this.tableFilter(this.table(ast, env), env.ctx); } finally { this.asFilter = prev; }
      return [f].flat().filter(Boolean).map(filter => ({ kind: 'filter', filter, keep }));
    }
    return [{ kind: 'filter', filter: this.boolFilter(ast, env), keep }];
  }

  // A table as a filter: on the columns it has lineage for. Rows of a model table filter its
  // expanded table.
  tableFilter(t, ctx) {
    if (t.whole) t = t.whole;
    // A row of values is those values: binds, each guarded by its condition.
    if (t.k === 'onerow') return t.cols.map((c, i) => c.lineage && { kind: 'bind', cols: [c.lineage], val: t.vals[i], guard: t.cond }).filter(Boolean);
    // Values before a table: those values, and the table on its own columns.
    if (t.k === 'prefix') {
      const binds = t.vals.map((v, i) => ({ kind: 'bind', cols: [t.cols[i].lineage], val: v, guard: t.cond }));
      return [...binds, this.tableFilter(t.src, ctx)].flat().filter(Boolean);
    }
    if (t.base) {
      const tables = this.model.expand(t.base, this.model.state(ctx.mods));
      const cols = [...tables.keys()].flatMap(n => this.model.table(n).columns);
      return { kind: 'rel', cols, src: t, idx: null, base: t.base };
    }
    const cols = [], idx = [];
    t.cols.forEach((c, i) => {
      if (c.lineage && !cols.includes(c.lineage)) { cols.push(c.lineage); idx.push(i); }
    });
    if (!cols.length) return null;
    // A calendar function's dates (functions/calendar.js) clear the calendar's columns.
    if (t.calendarClears) return { kind: 'rel', cols, src: t, idx, base: null, clears: t.calendarClears, calendar: t.calendar };
    return { kind: 'rel', cols, src: t, idx, base: null };
  }

  // A boolean filter, T[c] > 5: FILTER(ALL(T[c]), T[c] > 5), the predicate read on the
  // values of the columns it names.
  boolFilter(ast, env) {
    const cols = [];
    collectColumns(ast, this.model, cols);
    const tables = new Set(cols.map(c => c.table));
    if (tables.size > 1) throw semantic(`a CALCULATE filter can name the columns of one table only (${[...tables].map(t => `'${t.name}'`).join(', ')})`);
    const row = ir.newRow(cols.map(c => ({ name: c.name, lineage: c, t: c.type })), 'virtual', { open: true });
    const pred = this.scalar(ast, { ...env, rows: [...env.rows, row], boolFilter: row });
    row.open = false;
    if (!row.cols.length) throw semantic('a CALCULATE filter has to name a column');
    return { kind: 'pred', cols: row.cols.map(c => c.lineage), row, pred };
  }

  // ALLSELECTED (SQLBI's "definitive guide"): each of the columns `target` (null: every column
  // some shadow filter context covers) takes the filter of the last shadow that covers it in
  // place of its own. A column no shadow covers keeps its filters, or with `clear` (ALLSELECTED
  // of columns) loses them: all its values.
  allSelected(ctx, env, target = null, clear = false) {
    const shadows = env.shadows ?? [];
    const cols = target ? [...target] : [...new Set(shadows.flatMap(s => [...s.cols]))];
    const by = new Map(), drop = new Set();
    for (const c of cols) {
      let s = null;
      for (let i = shadows.length - 1; i >= 0 && !s; i--) if (shadows[i].cols.has(c)) s = shadows[i];
      if (s) {
        if (!by.has(s)) by.set(s, new Set());
        by.get(s).add(c);
        drop.add(c);
      } else if (clear) drop.add(c);
    }
    if (drop.size) ctx = ctx.remove(c => drop.has(c));
    // A SUMMARIZE group's rows (`group`, the filter its context transition adds besides its
    // values) widen with the iteration whose shadow is put back: the summarized table's rows
    // that have the group's values in the columns left alone (functions/table.js summarize).
    const back = new Set([...by.keys()].map(s => s.row).filter(Boolean));
    if (ctx.filters.some(f => back.has(f.group))) {
      const done = new Set(), out = [];
      for (const f of ctx.filters) {
        if (!back.has(f.group)) { out.push(f); continue; }
        if (done.has(f.group)) continue;
        done.add(f.group);
        out.push(...f.widen(c => drop.has(c)));
      }
      ctx = new Ctx(out, ctx.mods);
    }
    // The one-side rows an iterated model row reached (its expanded table's), with it (Power BI:
    // adv-ctx-allselected-shadow-filter-all-table).
    const reached = f => f.via && back.has(f.via) && (!target || f.cols.every(c => target.has?.(c) ?? [...target].includes(c)));
    if (ctx.filters.some(reached)) ctx = new Ctx(ctx.filters.filter(f => !reached(f)), ctx.mods);
    for (const [s, on] of by) ctx = this.shadowFilter(ctx, s, on);
    return ctx;
  }

  // What a shadow filter context puts back on its columns `on`.
  shadowFilter(ctx, s, on) {
    const sctx = s.src ? valuesCtx(s.src) : s.ctx;
    if (!sctx) {
      // Rows iterated that are not some columns' values: those rows, on the columns.
      for (const f of [this.tableFilter(s.src, s.ctx)].flat().filter(Boolean)) {
        const keep = f.cols.filter(c => on.has(c));
        if (keep.length) ctx = ctx.add(keep.length === f.cols.length ? f : narrow(f, keep));
      }
      return ctx;
    }
    // The values the filter context sctx leaves the columns. When the filters of sctx the
    // context lacks are all on those columns, putting them back is the same; otherwise the
    // values are a table.
    const missing = sctx.filters.filter(f => !ctx.filters.includes(f));
    if (missing.every(f => f.cols.every(c => on.has(c)))) return missing.reduce((x, f) => x.add(f), ctx);
    const byTable = new Map();
    for (const c of on) {
      if (!byTable.has(c.table)) byTable.set(c.table, []);
      byTable.get(c.table).push(c);
    }
    for (const [t, cs] of byTable) {
      const src = ir.values(t, sctx, cs, (tb, x) => this.scan(tb, x), this.blankRowRels(t).length > 0);
      ctx = ctx.add({ kind: 'rel', cols: cs, src, idx: cs.map((_, i) => i), base: null });
    }
    return ctx;
  }

  // The columns a table name covers, for ALL(T): its expanded table.
  expandedColumns(table, ctx) {
    const tables = this.model.expand(table, this.model.state(ctx.mods));
    return new Set([...tables.keys()].flatMap(n => this.model.table(n).columns));
  }
}

const GROUPBY_AGGREGATES = new Set(['SUMX', 'AVERAGEX', 'MINX', 'MAXX', 'COUNTX', 'COUNTAX', 'PRODUCTX',
  'STDEVX.S', 'STDEVX.P', 'VARX.S', 'VARX.P']);
// A variable that is KEEPFILTERS(...) itself: Power BI's error (visuals-between-slicer-keepfilters-
// filter-all), KEEPFILTERS being a filter argument of CALCULATE or a table a function scans.
function keepFiltersVar(d) {
  if (d.e?.k === 'call' && d.e.fn === 'KEEPFILTERS')
    throw semantic('KEEPFILTERS function can only be used as a top level filter argument of CALCULATE and CALCULATETABLE or with a table argument of a function performing a table scan.');
}

const BINOPS = { '+': 'add', '-': 'sub', '*': 'mul', '/': 'div', '^': 'pow', '&': 'concat', '=': 'eq', '==': 'eqs',
  '<>': 'ne', '<': 'lt', '<=': 'le', '>': 'gt', '>=': 'ge', '&&': 'and', '||': 'or' };
const COMPARE = new Set(['eq', 'eqs', 'ne', 'lt', 'le', 'gt', 'ge']);
// A parameter marker (sql.js): its CAST's type (CONVERT's words), and the types one can be.
const isMarker = a => a?.k === 'marker';
const MARKER_TYPES = { INTEGER: 'int', DOUBLE: 'double', STRING: 'string', BOOLEAN: 'bool', DATETIME: 'datetime' };
const MARKER_TYPES_OK = new Set(['int', 'double', 'decimal', 'string', 'bool', 'datetime', 'date']);

// `ast` with each name of `refs` replaced by its expression.
function substitute(ast, refs) {
  if (Array.isArray(ast)) return ast.map(x => substitute(x, refs));
  if (!ast || typeof ast !== 'object') return ast;
  if (ast.k === 'name' && refs.has(lc(ast.name))) return refs.get(lc(ast.name));
  return Object.fromEntries(Object.entries(ast).map(([k, v]) => [k, substitute(v, refs)]));
}

function parse(text, what) {
  try { return parseExpression(text); } catch (e) {
    if (e instanceof DaxError) e.message = `${what}: ${e.message}`;
    throw e;
  }
}

// The filter context a table is some columns' values in (VALUES, ALL, DISTINCT, a model
// table's rows, with columns added or not), or null.
function valuesCtx(x) {
  for (;;) {
    if (x.k === 'distinct' || x.k === 'withblank' || x.k === 'shared') x = x.src;
    else if (x.k === 'project' && (x.keep || x.items.every(i => i.expr.k === 'col' && i.expr.row === x.row))) x = x.src;
    else break;
  }
  return x.k === 'scan' ? x.ctx : null;
}

// The model columns an expression names directly (not inside an aggregate or an iterator):
// the columns of a boolean filter.
// A whole number token: a BigInt past a double's exact range (and within 64 bits), so that a
// neighbouring key is not the same number.
const wholeOf = v => (Number.isSafeInteger(Number(v)) || BigInt(v) > 9223372036854775807n ? Number(v) : BigInt(v));

// A call with fewer arguments than its function takes: DAX's error.
function enough(ast) {
  const n = minArgs(ast.fn), got = (ast.args ?? []).filter(a => a && a.k !== 'empty').length;
  if ((ast.args?.length ?? 0) > maxArgs(ast.fn)) throw semantic(`Too many arguments were passed to the ${ast.fn} function. The maximum argument count for the function is ${maxArgs(ast.fn)}.`);
  if ((ast.args?.length ?? 0) < n || got < Math.min(n, 1)) throw semantic(`Too few arguments were passed to the ${ast.fn} function. The minimum argument count for the function is ${n}.`);
}

const OPAQUE = new Set(['CALCULATE', 'CALCULATETABLE', 'FILTER', 'SUMX', 'AVERAGEX', 'MINX', 'MAXX', 'COUNTX', 'COUNTAX', 'XNPV', 'XIRR',
  'CONCATENATEX', 'PRODUCTX', 'MEDIANX', 'RANKX', 'RANK', 'ROWNUMBER', 'SUM', 'AVERAGE', 'AVERAGEA', 'MIN', 'MINA', 'MAX',
  'MAXA', 'COUNT', 'COUNTA', 'COUNTROWS', 'HASONEFILTER',
  'DISTINCTCOUNT', 'DISTINCTCOUNTNOBLANK', 'COUNTBLANK', 'VALUES', 'DISTINCT', 'ALL', 'SELECTEDVALUE', 'HASONEVALUE',
  'ISFILTERED', 'ISCROSSFILTERED', 'ISINSCOPE', 'ISSUBTOTAL', 'LOOKUPVALUE', 'RELATED', 'EARLIER', 'EARLIEST', 'TOPN', 'MEDIAN',
  'PRODUCT', 'STDEV.S', 'STDEV.P', 'VAR.S', 'VAR.P', 'STDEVX.S', 'STDEVX.P', 'VARX.S', 'VARX.P', 'PERCENTILE.INC',
  'PERCENTILE.EXC', 'PERCENTILEX.INC', 'PERCENTILEX.EXC', 'FIRSTNONBLANK', 'LASTNONBLANK', 'CONTAINS', 'ISEMPTY']);
function collectColumns(ast, model, out) {
  if (!ast || typeof ast !== 'object') return;
  if (ast.k === 'col' && ast.table) {
    const c = model.findColumn(ast.table, ast.name);
    if (c && !out.includes(c)) out.push(c);
    return;
  }
  if (ast.k === 'call' && (OPAQUE.has(ast.fn) || TABLE.has(ast.fn))) return;
  for (const x of [ast.e, ast.l, ast.r, ast.body, ...(ast.args ?? []), ...(ast.items ?? [])]) collectColumns(x, model, out);
  if (ast.k === 'var') ast.defs.forEach(d => collectColumns(d.e, model, out));
}

const DYNAMIC = Symbol('dynamic');
// An item's value in one of its group's columns.
const itemValue = g => (it, c) => (c === g.column ? it.name : c === g.ordinal ? it.ordinal : DYNAMIC);
// The model column (or the position) a column reference names, and its position in its row.
const colOf = x => (typeof x.ref === 'number' ? x.row.cols[x.ref].lineage ?? x.ref : x.ref);
const colIndex = x => (typeof x.ref === 'number' ? x.ref : x.row.cols.findIndex(c => c.lineage === x.ref));
// The filters on a calculation group's columns.
const groupFilters = (g, ctx) => ctx.filters.filter(f => f.cols.some(c => c.table === g.table));
// The filters that select a calculation group's item: those on its name column (a table
// filter of the group's rows filters it too). A filter on the ordinal alone selects none,
// so the measure is left as it is; nor does it meet one on the name: name "PY" with the
// ordinal of another item still applies PY, though no row of the group's table has both.
const itemFilters = (g, ctx) => groupFilters(g, ctx).filter(f => f.cols.includes(g.column));
// Select the same items as the SQL predicate, folding only ASCII letters.
const sameValue = (a, b) => a === b || (typeof a === 'string' && typeof b === 'string' && ir.asciiUpper(a) === ir.asciiUpper(b));

// The value of an expression of constants (and of `col`, which gives a column's value), or
// DYNAMIC (thrown) when it is not one this can work out.
function constValue(x, col) {
  const v = y => constValue(y, col);
  switch (x.k) {
    case 'lit': return x.v;
    case 'col': { const r = col(x); if (r === DYNAMIC) throw DYNAMIC; return r; }
    case 'op': {
      const a = x.a.map(v);
      switch (x.op) {
        case 'eq': case 'eqs': return sameValue(a[0], a[1]);
        case 'ne': return !sameValue(a[0], a[1]);
        case 'lt': return a[0] < a[1];
        case 'le': return a[0] <= a[1];
        case 'gt': return a[0] > a[1];
        case 'ge': return a[0] >= a[1];
        case 'and': return !!a[0] && !!a[1];
        case 'or': return !!a[0] || !!a[1];
        case 'not': return !a[0];
        case 'bool': return !!a[0];
        case 'in': return a.slice(1).some(y => sameValue(a[0], y));
        case 'concat': return `${a[0] ?? ''}${a[1] ?? ''}`;
      }
      throw DYNAMIC;
    }
    case 'fn':
      if (x.name === 'isblank') return v(x.a[0]) === null;
      if (x.name === 'upper') return String(v(x.a[0]) ?? '').toUpperCase();
      if (x.name === 'lower') return String(v(x.a[0]) ?? '').toLowerCase();
      throw DYNAMIC;
    case 'case': {
      for (const [c, r] of x.w) if (v(c) === true) return v(r);
      return v(x.e);
    }
  }
  throw DYNAMIC;
}

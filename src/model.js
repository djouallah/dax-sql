// The semantic model: dax-sql's model object (below) read into tables, columns, measures and
// relationships, and the questions the compiler asks of relationships:
//   expand(table)      the tables whose columns a row of `table` reaches by following
//                      relationships from the many side to the one side (DAX's expanded
//                      table), each with the path of joins that reaches it
//   inbound(table)     the relationships a filter enters `table` by from outside its expanded
//                      table (the one side of a bidirectional one, a many-to-many)
//   reaches(from, to)  whether a filter on `from` propagates to `to`
//   oneSides(table)    the relationships `table` is the one side of
//   securityPaths(..)  two ways a secured table's filter reaches a table, if there are two
// They depend on which relationships are active and in which direction they filter, which
// USERELATIONSHIP and CROSSFILTER change inside a CALCULATE: a `RelState` says that.
// Names are looked up without regard to case, as in DAX.
//
// The model object is no file format: a reader turns one into it (formats/: TMSL, Apache
// Ossie). Its shape (DESIGN.md, "The model"), every property optional unless said:
//   { name, description, aiContext, culture, compatibilityLevel, discourageImplicitMeasures,
//     sqlOnly (its expressions are SQL's, none DAX: a SQL query of it compares text as the engine),
//     tables: [{ name (required), source: { schema, entity }, dax (a calculated table),
//       hidden, dataCategory, description, autoDate (Power BI's auto date/time table),
//       partition (the name of its partition),
//       columns: [{ name (required), type: string|int|double|decimal|datetime|bool|variant,
//         source (the stored column; its name by default), dax (a calculated column), key,
//         nullable, dataCategory, fieldParameter (the fields column of a field parameter),
//         hidden, description, formatString, displayFolder, sortBy (a column of its table),
//         internal (read by the model's own expressions; no name in SQL, listed nowhere),
//         extendedProperties: [{ name, type: json|string, value }] }],
//       measures: [{ name (required), dax (required), formatString, formatExpression (a
//         dynamic format string: DAX), detailRows (its detail rows expression: DAX, a table),
//         hidden, description, displayFolder }],
//       calculationGroup: { precedence, items: [{ name, ordinal, dax, formatString }],
//         multipleOrEmpty, noSelection },
//       calendars: [{ name (required), groups: [{ unit (year, quarter, month, week, date,
//         quarterOfYear, monthOfYear, ...; none: time-related columns), primary, associated: [],
//         columns: [] }] }] (calendar-based time intelligence: columns of the table, by name) }],
//     relationships: [{ name, from: { table, column }, to: { table, column } (required),
//       active (true), crossFilter: single|both (single), fromCardinality: many|one (many),
//       toCardinality: many|one (one), assumeIntegrity, securityFilter: single|both|none }],
//     roles: [{ name, description, modelPermission (read), filters: [{ table, dax }],
//       hidden: [{ table, column }] }] }   (hidden: object-level
//       security, a table, or a column of one)
// A table is one of the lakehouse (`source`, else its name), calculated (`dax`: `calc` here)
// or a calculation group (`calcGroup`: its items); `roles` hold the row-level security
// filters of each role.
import { semantic } from './errors.js';

const TYPES = new Set(['string', 'int', 'double', 'decimal', 'datetime', 'bool', 'variant']);

const lc = s => String(s).toLowerCase();

// A calendar (calendar-based time intelligence): its units, each with its primary column and
// those associated with it (the same unit: Month Name with Month), and its time-related
// columns. `unitOf` is the unit a column has in any calendar of its table (a filter on it
// is at that unit, whichever calendar a function uses).
const UNITS = new Set(['year', 'quarter', 'month', 'week', 'date', 'quarterOfYear', 'monthOfQuarter', 'monthOfYear',
  'weekOfQuarter', 'weekOfMonth', 'weekOfYear', 'dayOfYear', 'dayOfQuarter', 'dayOfMonth', 'dayOfWeek']);
function calendarOf(k, table) {
  if (typeof k?.name !== 'string' || !k.name) throw semantic(`a calendar of '${table.name}' has no name`);
  const col = n => {
    const c = table.colMap.get(lc(n));
    if (!c) throw semantic(`calendar '${k.name}': '${table.name}' has no column [${n}]`);
    return c;
  };
  const units = new Map(), related = [];
  for (const g of k.groups ?? []) {
    if (!g.unit) { related.push(...(g.columns ?? []).map(col)); continue; }
    const unit = [...UNITS].find(u => lc(u) === lc(g.unit));
    if (!unit) throw semantic(`calendar '${k.name}': no time unit ${g.unit}`);
    if (!g.primary) throw semantic(`calendar '${k.name}': the ${unit} unit has no primary column`);
    units.set(unit, { primary: col(g.primary), cols: [col(g.primary), ...(g.associated ?? []).map(col)] });
  }
  table.unitOf ??= new Map();
  table.timeRelated ??= new Set();
  for (const [u, { cols }] of units) for (const c of cols) if (!table.unitOf.has(c)) table.unitOf.set(c, u);
  for (const c of related) table.timeRelated.add(c);
  return { name: k.name, table, units, related };
}

export class Model {
  constructor(model) {
    if (!Array.isArray(model?.tables)) throw semantic('the model has no tables (a model object: { tables, relationships, roles })');
    model.tables.forEach((t, i) => {
      if (!t || typeof t !== 'object' || typeof t.name !== 'string' || !t.name) throw semantic(`the model's table ${i} has no name (tables[${i}].name)`);
    });
    if (model.relationships != null && !Array.isArray(model.relationships)) throw semantic('the relationships of the model are not a list');
    (model.relationships ?? []).forEach((r, i) => {
      for (const side of ['from', 'to']) if (!r?.[side]?.table || !r[side].column) throw semantic(`the model's relationship ${i} has no ${side} table and column (relationships[${i}].${side})`);
    });
    // The model object as given: INFO.* (functions/info.js) reads what it describes from it.
    this.def = model;
    this.name = model.name ?? null;
    this.culture = model.culture ?? 'en-US';
    this.description = model.description ?? null;
    this.aiContext = model.aiContext ?? null;
    this.sqlOnly = model.sqlOnly === true;
    this.tables = new Map();
    this.measures = new Map();
    this.calendars = new Map();
    for (const t of model.tables) this.addTable(t);
    this.relationships = (model.relationships ?? []).map((r, i) => this.relationship(r, i));
    // Calculation groups, the one with the highest precedence first (it is applied outermost).
    this.calcGroups = [...this.tables.values()].filter(t => t.calcGroup).map(t => t.calcGroup)
      .sort((a, b) => b.precedence - a.precedence);
    this.roles = (model.roles ?? []).map(r => ({
      name: r.name,
      filters: (r.filters ?? []).filter(f => f.dax?.trim()).map(f => ({ table: this.table(f.table), text: f.dax })),
      hidden: (r.hidden ?? []).map(h => (h.column == null ? { table: this.table(h.table) } : { column: this.column(h.table, h.column) })),
    }));
    // A column is unique when it is a key, or the one side of a relationship.
    for (const r of this.relationships) {
      if (r.toCard === 'one') r.to.unique = true;
      if (r.fromCard === 'one') r.from.unique = true;
    }
    for (const t of this.tables.values()) t.key ??= t.columns.find(c => c.unique) ?? null;
    this._state = new Map();
    this._expand = new Map();
  }

  addTable(t) {
    if (this.tables.has(lc(t.name))) throw semantic(`the model already has a table '${t.name}'`);
    const table = { name: t.name, columns: [], colMap: new Map(), key: null, dataCategory: t.dataCategory ?? null,
      source: { schema: t.source?.schema ?? null, entity: t.source?.entity ?? t.name }, hidden: !!t.hidden,
      description: t.description ?? null, aiContext: t.aiContext ?? null, autoDate: !!t.autoDate };
    if (t.dax != null) table.calc = t.dax;
    for (const c of t.columns ?? []) {
      if (table.colMap.has(lc(c.name))) throw semantic(`'${t.name}' already has a column [${c.name}]`);
      const col = {
        table, name: c.name, id: `${lc(t.name)}[${lc(c.name)}]`,
        type: TYPES.has(c.type) ? c.type : 'variant',
        source: c.source ?? c.name,
        expr: c.dax ?? null,
        unique: !!c.key, nullable: c.nullable !== false, dataCategory: c.dataCategory ?? null,
        fieldParameter: !!c.fieldParameter,
        hidden: !!c.hidden, description: c.description ?? null, aiContext: c.aiContext ?? null, formatString: c.formatString ?? null, displayFolder: c.displayFolder ?? null,
        internal: !!c.internal,
      };
      if (c.key) { table.key = col; (table.keys ??= []).push(col); }
      table.columns.push(col);
      table.colMap.set(lc(c.name), col);
    }
    // A key of several columns (`keys`, a row's identity): none of them is unique on its own.
    if (table.keys?.length > 1) {
      for (const k of table.keys) k.unique = false;
      table.key = null;
    }
    if (t.calculationGroup) table.calcGroup = calcGroupOf(t.calculationGroup, table);
    table.calendars = (t.calendars ?? []).map(k => calendarOf(k, table));
    for (const k of table.calendars) {
      if (this.calendars.has(lc(k.name))) throw semantic(`the model has two calendars '${k.name}'`);
      this.calendars.set(lc(k.name), k);
    }
    this.tables.set(lc(t.name), table);
    for (const ms of t.measures ?? []) this.addMeasure(table, ms.name, ms.dax, ms.formatString, ms.sql, ms);
    return table;
  }

  // `shown`: what a model's user sees of it (hidden, description, displayFolder).
  addMeasure(table, name, expression, formatString = null, sql = null, shown = {}) {
    if (this.measures.has(lc(name))) throw semantic(`the model already has a measure [${name}]`);
    this.measures.set(lc(name), { name, table, text: expression, ast: null, formatString: formatString ?? null, sql: sql ?? null,
      window: shown.window ?? null,
      hidden: !!shown.hidden, description: shown.description ?? null, aiContext: shown.aiContext ?? null, displayFolder: shown.displayFolder ?? null,
      formatExpression: shown.formatExpression ?? null, detailRows: shown.detailRows ?? null });
  }

  relationship(r, i) {
    // One to many, written from its one side: the same relationship from its many side (a filter
    // moves from `to` to `from`, and a table expands from `from` to `to`, whichever way it is written).
    if (r.fromCardinality === 'one' && r.toCardinality === 'many') r = { ...r, from: r.to, to: r.from, fromCardinality: 'many', toCardinality: 'one' };
    const from = this.column(r.from.table, r.from.column), to = this.column(r.to.table, r.to.column);
    return {
      name: r.name ?? `rel${i}`, from, to,
      // A table related to itself (Ossie has them, an employee's manager): DAX has no such
      // relationship, so it filters nothing and nothing activates it.
      self: from.table === to.table,
      active: r.active !== false && from.table !== to.table,
      cross: r.crossFilter === 'both' ? 'both' : 'single',
      fromCard: r.fromCardinality ?? 'many',
      toCard: r.toCardinality ?? 'one',
      ri: !!r.assumeIntegrity,
      // Row-level security moves from the one side to the many side, and back if set so.
      security: r.securityFilter === 'both' || r.securityFilter === 'none' ? r.securityFilter : 'single',
    };
  }

  table(name) {
    const t = this.tables.get(lc(name));
    if (!t) throw semantic(`the model has no table '${name}'`);
    return t;
  }
  hasTable(name) { return this.tables.has(lc(name)); }
  column(table, name) {
    const t = typeof table === 'string' ? this.table(table) : table;
    const c = this.visible(t.colMap.get(lc(name)));
    if (!c) throw semantic(`the model has no column '${t.name}'[${name}]`);
    return c;
  }
  findColumn(table, name) {
    const t = this.tables.get(lc(table));
    return this.visible(t?.colMap.get(lc(name)));
  }
  // A column a query defines is that query's own (its copy of the model, see fork): another
  // compilation of the same model, in a callback of this one, does not see it.
  visible(c) { return c && c.owner && c.owner !== this ? null : c ?? null; }
  measure(name) { return this.measures.get(lc(name)) ?? null; }
  calendar(name) { return this.calendars.get(lc(name)) ?? null; }

  // A copy for one query: DEFINE MEASURE adds to it, not to the model. With `hidden` (object-level
  // security: { tables, columns }, Sets), the names a query writes do not reach what it hides: a
  // hidden table or column is no name (as one the model lacks), and a measure of a hidden table
  // none either. The model's own reads (relationships, joins, calculated columns) still see them.
  fork(hidden = null) {
    const f = Object.create(Model.prototype);
    Object.assign(f, this);
    f.measures = new Map(this.measures);
    if (hidden && (hidden.tables.size || hidden.columns.size)) {
      const base = Model.prototype;
      f.isHidden = c => hidden.columns.has(c) || hidden.tables.has(c.table);
      f.hasTable = name => base.hasTable.call(f, name) && !hidden.tables.has(base.table.call(f, name));
      f.findColumn = (table, name) => {
        const c = base.findColumn.call(f, table, name);
        return c && !f.isHidden(c) ? c : null;
      };
      f.column = (table, name) => {
        const t = typeof table === 'string' ? base.table.call(f, table) : table;
        if (hidden.tables.has(t)) throw semantic(`Failed to resolve name '${t.name}'. It is not a valid table, variable, or function name`);
        const c = base.column.call(f, t, name);
        if (f.isHidden(c)) throw semantic(`Column '${c.name}' in table '${t.name}' cannot be found or may not be used in this expression`);
        return c;
      };
      f.measure = name => {
        const m = base.measure.call(f, name);
        return m && !hidden.tables.has(m.table) ? m : null;
      };
    }
    return f;
  }
  // Whether object-level security hides a column (fork).
  isHidden() { return false; }

  // DEFINE COLUMN: a calculated column of a table for the time of one query. The table is
  // the model's, so the column is there for everything that reads the table's columns (ALL
  // of the table, context transition, a scan) until dropQueryColumns takes it out again.
  // `query` computes it: { row, expr } once compiled.
  addQueryColumn(table, name) {
    if (table.colMap.has(lc(name))) throw semantic(`DEFINE COLUMN: '${table.name}' already has a column [${name}]`);
    const col = { table, name, id: `${lc(table.name)}[${lc(name)}]`, type: 'variant', source: name, expr: name,
      unique: false, dataCategory: null, fieldParameter: false, query: {}, owner: this };
    table.columns.push(col);
    table.colMap.set(lc(name), col);
    return col;
  }
  // DEFINE TABLE: a calculated table for the time of one query (as DEFINE COLUMN's columns,
  // until dropQueryTables), its rows `ir` (the table's expression compiled with the query), its
  // columns named as the table's.
  addQueryTable(name, ir) {
    if (this.tables.has(lc(name))) throw semantic(`DEFINE TABLE: the model has a table '${name}' already`);
    const strip = s => String(s).replace(/^.*\[(.*)\]$/, '$1');
    const table = this.addTable({ name, dax: '', columns: ir.cols.map(c => ({ name: strip(c.name), type: c.t })) });
    table.queryIr = ir;
    table.calc = true;
    for (const c of table.columns) c.owner = this;
    return table;
  }
  dropQueryTables(tables) {
    for (const t of tables) if (this.tables.get(lc(t.name)) === t) this.tables.delete(lc(t.name));
  }
  dropQueryColumns(cols) {
    for (const col of cols) {
      const t = col.table, i = t.columns.indexOf(col);
      if (i >= 0) t.columns.splice(i, 1);
      if (t.colMap.get(lc(col.name)) === col) t.colMap.delete(lc(col.name));
    }
  }

  // The relationships as a RelState changes them: [{ rel, active, cross }], cross one of
  // 'single' (one side filters many), 'both', 'none', 'reverse' (many side filters one).
  state(mods) {
    if (mods?.security) return this.securityState();
    const key = mods ? JSON.stringify([[...mods.active], [...mods.cross]]) : '';
    let s = this._state.get(key);
    if (!s) {
      s = this.relationships.map(rel => {
        let active = rel.active, cross = rel.cross;
        if (mods?.active.has(rel.name) && !rel.self) active = mods.active.get(rel.name);
        if (mods?.cross.has(rel.name)) cross = mods.cross.get(rel.name);
        // A one-to-one relationship filters both ways.
        if (rel.fromCard === 'one' && rel.toCard === 'one' && cross === 'single') cross = 'both';
        return { rel, active, cross };
      });
      s.key = key;
      this._state.set(key, s);
    }
    return s;
  }

  // The relationships as row-level security moves along them: the active ones, from the one
  // side to the many side, or both ways when their security filtering says so (none: not at
  // all). CROSSFILTER and USERELATIONSHIP do not change them.
  securityState() {
    if (!this._security) {
      const s = this.relationships.map(rel => {
        let cross = rel.security === 'both' ? 'both' : rel.security === 'none' ? 'none' : 'single';
        if (rel.fromCard === 'one' && rel.toCard === 'one' && cross === 'single') cross = 'both';
        return { rel, active: rel.active, cross };
      });
      s.key = 'security';
      this._security = s;
    }
    return this._security;
  }

  // Two join paths along which the rows a role keeps of table `from` reach table `to`, when
  // one of them crosses relationship `only`, which `state` (a CROSSFILTER) makes filter from its
  // many side to its one side for the query only; null otherwise. Security moves along the
  // relationships as securityState says, and the secured rows of that many side filter its
  // one side (either side of a many-to-many one, the other way to the one its security takes).
  // DAX joins the tables that filter a table as a tree, so a second path is an
  // error: a secured table that filters a fact table is filtered back by it, say. Each path
  // is the list of its tables.
  securityPaths(from, to, state, only) {
    const edges = [];
    for (const { rel, active, cross } of this.securityState()) {
      if (!active || rel.security === 'none') continue;
      edges.push({ a: rel.to.table, b: rel.from.table, query: false });
      if (cross === 'both') edges.push({ a: rel.from.table, b: rel.to.table, query: false });
    }
    for (const { rel, active, cross } of state) {
      const mm = rel.fromCard === 'many' && rel.toCard === 'many';
      if (rel !== only || !active || rel.fromCard !== 'many' || rel.toCard !== 'one' && !mm || rel.cross !== 'single') continue;
      if (rel.security === 'both' || cross !== 'both' && cross !== 'reverse') continue;
      edges.push({ a: rel.from.table, b: rel.to.table, query: true });
    }
    if (!edges.some(e => e.query)) return null;
    const paths = from === to ? [{ path: [from], query: false }] : [];
    const walk = (t, path, query) => {
      for (const e of edges) {
        if (e.a !== t) continue;
        if (e.b === to) paths.push({ path: [...path, to], query: query || e.query });
        // On past `to` too: a table the role reaches may reach itself again (Category's rows reach
        // Product, which with Sales-Product both ways reaches Product again through Sales).
        if (!path.includes(e.b)) walk(e.b, [...path, e.b], query || e.query);
      }
    };
    walk(from, [from], false);
    const q = paths.find(p => p.query);
    return q && paths.length > 1 ? [paths.find(p => p !== q).path, q.path] : null;
  }

  // The expanded table of `table`: Map(table name -> [hops]) where a hop is
  // { rel, from: column on this side, to: column on the far side }. `exclude` names tables
  // the walk does not enter. For filters, a relationship CROSSFILTER turned off (or turned
  // to filter the other way) is not followed; for `lookup` (RELATED, reading a related
  // column) every active one is.
  // With `security`, the relationships row-level security moves along: all but those whose
  // securityFilteringBehavior is none, whatever CROSSFILTER says.
  expand(table, state, exclude = null, lookup = false, security = false) {
    const key = `${table.name}|${state.key}|${exclude ? [...exclude].sort().join(',') : ''}|${lookup}|${security}`;
    let out = this._expand.get(key);
    if (out) return out;
    out = new Map([[table.name, []]]);
    const queue = [table];
    while (queue.length) {
      const t = queue.shift(), path = out.get(t.name);
      for (const { rel, active, cross } of state) {
        if (!active || rel.fromCard === 'many' && rel.toCard === 'many') continue;
        if (security) { if (rel.security === 'none') continue; }
        else if (!lookup && (cross === 'none' || cross === 'reverse')) continue;
        // Many side to one side; a one-to-one relationship expands both ways.
        let hop = null;
        if (rel.from.table === t) hop = { rel, from: rel.from, to: rel.to };
        else if (rel.to.table === t && rel.fromCard === 'one') hop = { rel, from: rel.to, to: rel.from };
        if (!hop) continue;
        const next = hop.to.table;
        if (out.has(next.name) || exclude?.has(next.name)) continue;
        out.set(next.name, [...path, hop]);
        queue.push(next);
      }
    }
    this._expand.set(key, out);
    return out;
  }

  // The edges along which a filter moves into `table` from a table that is not in its
  // expanded table: the one side of a bidirectional relationship from its many side, and
  // either side of a many-to-many relationship. [{ rel, here: column of `table`, there }].
  inbound(table, state) {
    const out = [];
    for (const { rel, active, cross } of state) {
      if (!active || cross === 'none') continue;
      const mm = rel.fromCard === 'many' && rel.toCard === 'many';
      if (rel.to.table === table && rel.fromCard === 'many' && (cross === 'both' || cross === 'reverse' || mm && cross !== 'single'))
        out.push({ rel, here: rel.to, there: rel.from });
      if (mm && rel.from.table === table && cross !== 'reverse') out.push({ rel, here: rel.from, there: rel.to });
    }
    return out;
  }

  // The relationships `table` is a one side of, whose other side may hold keys it lacks: the one
  // side of a many-to-one relationship, and either side of a one-to-one relationship, relying on
  // referential integrity or not (the flag is DirectQuery's: an imported model has its blank row
  // all the same). [{ rel, one: column of `table`, many: the other side's }]: a column of `table`
  // whose values are unique.
  oneSides(table) {
    const out = [];
    for (const r of this.relationships) {
      if (r.toCard !== 'one' || r.self) continue;
      if (r.to.table === table) out.push({ rel: r, one: r.to, many: r.from });
      if (r.fromCard === 'one' && r.from.table === table) out.push({ rel: r, one: r.from, many: r.to });
    }
    return out;
  }

  // Whether `table` has DAX's blank row. Direct Lake: a table on the one side of a relationship
  // has it whatever the keys, unless every relationship it is the one side of (an inactive one
  // too) relies on referential integrity.
  blankCapable(table) {
    return this.oneSides(table).some(({ rel }) => !rel.ri);
  }

  // Whether a filter on table `from` reaches table `to`.
  reaches(from, to, state) {
    if (from === to) return true;
    const seen = new Set([from.name]), queue = [from];
    while (queue.length) {
      const t = queue.shift();
      for (const { rel, active, cross } of state) {
        if (!active || cross === 'none') continue;
        const mm = rel.fromCard === 'many' && rel.toCard === 'many';
        const steps = [];
        // One side to many side, unless the direction is reversed.
        if (rel.to.table === t && cross !== 'reverse') steps.push(rel.from.table);
        if (rel.from.table === t && (cross === 'both' || cross === 'reverse' || rel.fromCard === 'one' || mm && cross !== 'single')) steps.push(rel.to.table);
        for (const n of steps) {
          if (n === to) return true;
          if (!seen.has(n.name)) { seen.add(n.name); queue.push(n); }
        }
      }
    }
    return false;
  }

  // NAMEOF: 'Table'[Name] of a column, or of a measure under its home table.
  nameOf(ref) {
    const m = !ref.table || !this.findColumn(ref.table, ref.name) ? this.measure(ref.name) : null;
    if (m) return `'${m.table.name}'[${m.name}]`;
    const c = this.column(ref.table, ref.name);
    return `'${c.table.name}'[${c.name}]`;
  }

  // The relationship between two columns, either way round.
  relationshipOf(a, b) {
    return this.relationships.find(r => r.from === a && r.to === b || r.from === b && r.to === a) ?? null;
  }
}

// A calculation group: its items, the column that names them (and the one that orders them),
// its precedence, and what it does when the filter context selects none or several of them.
function calcGroupOf(g, table) {
  const named = table.columns.find(c => lc(c.source) === 'name') ?? table.columns.find(c => c.type === 'string');
  const ordinal = table.columns.find(c => lc(c.source) === 'ordinal') ?? null;
  const expr = e => (e?.trim() ? e : null);
  return {
    table, column: named, ordinal, precedence: g.precedence ?? 0,
    items: (g.items ?? []).map((it, i) => ({ name: it.name, ordinal: it.ordinal ?? i, text: it.dax, ast: null,
      formatString: expr(it.formatString) })),
    multipleOrEmpty: expr(g.multipleOrEmpty),
    noSelection: expr(g.noSelection),
  };
}

// Whether a date column is the one filtered as a date table's: a column of a table marked
// as a date table (dataCategory Time) that is its key, or the date-typed one side of a
// relationship. A filter on it removes the filters on the rest of its table.
// The caller's orphans option (index.js), memoized for one compilation: for a relationship, read
// from its many side `many` to its one side `one`, true when the many side holds a key the one side
// lacks (a NULL or empty one too), false when it holds none, undefined when it is not known.
export const orphanHint = options => relHint(options?.orphans);
// The mixedCase option, the same way: false when no key on one side is a key on the other only by
// ignoring the case of its letters.
export const caseHint = options => relHint(options?.mixedCase);
function relHint(f) {
  if (typeof f !== 'function') return () => undefined;
  const memo = new Map();
  return (rel, one, many) => {
    const d = relSide(rel, one, many);
    if (!memo.has(d.key)) {
      const v = f(d);
      memo.set(d.key, v === true || v === false ? v : undefined);
    }
    return memo.get(d.key);
  };
}
// A relationship read from its many side to its one side, as the orphans option and orphanCheck
// name it: { key (stable: the relationship's name, the many side's table and column), name,
// many: { table, column }, one: { table, column } }.
export function relSide(rel, one, many) {
  return { key: `${rel.name}|${many.table.name}|${many.name}`, name: rel.name, many: { table: many.table.name, column: many.name }, one: { table: one.table.name, column: one.name } };
}

export function isDateKey(model, col) {
  if (col.type !== 'datetime') return false;
  if (col.table.dataCategory === 'Time' && (col.unique || col.table.key === col)) return true;
  return model.relationships.some(r => r.to === col && r.active);
}

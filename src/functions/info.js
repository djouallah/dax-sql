// The INFO functions: the model described as tables, as Power BI's INFO.* (its TMSCHEMA and
// DISCOVER rowsets) lists it. The compiler knows the whole model, so each is a constant table,
// its rows written out at compile time: no filter context reaches it, and it works wherever a
// table does. Columns, their order and their codes are Power BI's; each object has an ID, given
// in the order of the model's definition (a table, its RowNumber column, its columns, partition,
// measures and calculation group). What the model object does not hold (storage, data sources,
// perspectives, translations, the deployed catalog's own state) is a table of no rows.
//
// The INFO.VIEW functions take no argument and list names instead of IDs; they are the only ones a
// member of a role may call, and object-level security hides from them what it hides. The others
// take restrictions: pairs of a column name and a value, rows with that value kept.
import * as ir from '../ir.js';
import { semantic } from '../errors.js';
import { parseExpression, parseQuery } from '../parser.js';
import { SCALAR, TABLE, MODIFIERS } from './index.js';

const lc = s => String(s).toLowerCase();
const ROW_NUMBER = 'RowNumber-2662979B-1795-4F74-8F37-6A1BA8059B61';

// A table's columns, "Name:type" (i int, s text, b true/false, d date, f number).
const TYPE = { i: 'int', s: 'string', b: 'bool', d: 'datetime', f: 'double' };
const cols = spec => spec.trim().split(/\s+/).map(x => { const [n, t] = x.split(':'); return [n, TYPE[t]]; });

// Analysis Services' data types: their codes, and their names in the INFO.VIEW functions.
const DATA_TYPE = { string: 2, int: 6, double: 8, datetime: 9, decimal: 10, bool: 11, variant: 20 };
const TYPE_NAME = { string: 'Text', int: 'Integer', double: 'Number', datetime: 'Date', decimal: 'Currency', bool: 'True/False', variant: 'Variant' };
const PERMISSION = { none: 1, read: 2, readrefresh: 3, refresh: 4, administrator: 5 };
const CARD = { one: 1, many: 2 };
const SECURITY = { single: 1, both: 2, none: 3 };

// --- the model's objects, numbered ---------------------------------------------------------------

// Kept for each model (its forks share its tables).
const catalogs = new WeakMap();
function catalog(model) {
  const def = model.def;
  let cat = catalogs.get(model.tables);
  if (cat) return cat;
  let n = 0;
  const id = () => ++n;
  cat = { modelId: id(), tables: [], columns: [], measures: [], items: [], relationships: [], roles: [], permissions: [], columnPermissions: [], byColumn: new Map() };
  for (const td of def.tables) {
    const t = model.tables.get(lc(td.name));
    const T = { id: id(), def: td, t, name: td.name, storage: id(), columns: [], measures: [], group: null, partition: null };
    const keyed = (td.columns ?? []).some(c => c.key);
    const add = c => { c.hierarchy = id(); c.storage = id(); T.columns.push(c); cat.columns.push(c); };
    add({ id: id(), table: T, name: ROW_NUMBER, kind: 'rownumber', type: 'int', isKey: !keyed, def: {} });
    for (const cd of td.columns ?? []) {
      if (cd.internal) continue;
      const kind = cd.dax != null ? 'calculated' : td.dax != null ? 'calctable' : 'data';
      const c = { id: id(), table: T, name: cd.name, kind, type: DATA_TYPE[cd.type] ? cd.type : 'variant', isKey: !!cd.key, def: cd, col: t.colMap.get(lc(cd.name)) };
      add(c);
      if (c.col) cat.byColumn.set(c.col, c);
    }
    T.partition = { id: id(), name: td.partition ?? td.name };
    for (const md of td.measures ?? []) {
      const m = { id: id(), table: T, name: md.name, text: md.dax, def: md };
      T.measures.push(m);
      cat.measures.push(m);
    }
    const g = td.calculationGroup;
    if (g) {
      T.group = { id: id(), table: T, precedence: g.precedence ?? 0 };
      const items = (g.items ?? []).map((it, i) => ({ ...it, ordinal: it.ordinal ?? i })).sort((a, b) => a.ordinal - b.ordinal);
      for (const it of items) cat.items.push({ id: id(), group: T.group, name: it.name, ordinal: it.ordinal, text: it.dax, format: it.formatString?.trim() ? { id: id(), text: it.formatString } : null });
    }
    cat.tables.push(T);
  }
  const tableOf = name => cat.tables.find(T => lc(T.name) === lc(name));
  for (const T of cat.tables) for (const c of T.columns) c.sortBy = c.def.sortBy ? T.columns.find(x => x.kind !== 'rownumber' && lc(x.name) === lc(c.def.sortBy)) ?? null : null;
  (def.relationships ?? []).forEach((rd, i) => {
    const r = model.relationships[i];
    cat.relationships.push({ id: id(), name: r.name, def: rd, rel: r, from: cat.byColumn.get(r.from), to: cat.byColumn.get(r.to), storage: id() });
  });
  for (const rd of def.roles ?? []) {
    const R = { id: id(), name: rd.name, def: rd, permissions: [] };
    const perm = name => {
      const T = tableOf(name);
      let p = R.permissions.find(x => x.table === T);
      if (!p && T) { p = { id: id(), role: R, table: T, filter: null, hidden: false, columns: [] }; R.permissions.push(p); cat.permissions.push(p); }
      return p;
    };
    for (const f of rd.filters ?? []) { const p = perm(f.table); if (p && f.dax?.trim()) p.filter = f.dax; }
    for (const h of rd.hidden ?? []) {
      const p = perm(h.table);
      if (!p) continue;
      if (h.column == null) { p.hidden = true; continue; }
      const c = p.table.columns.find(x => x.kind !== 'rownumber' && lc(x.name) === lc(h.column));
      if (c) { const cp = { id: id(), permission: p, column: c }; p.columns.push(cp); cat.columnPermissions.push(cp); }
    }
    cat.roles.push(R);
  }
  cat.properties = [];
  for (const c of cat.columns) for (const p of c.def.extendedProperties ?? []) cat.properties.push({ id: id(), column: c, ...p });
  // Calendars (calendar-based time intelligence): each a table's, its groups of columns by time
  // unit (TOM's TimeUnit; 0 the time-related columns), each column of a group referenced.
  // A measure's dynamic format string: a format string definition of its own.
  for (const m of cat.measures) if (m.def.formatExpression) m.format = { id: id(), text: m.def.formatExpression };
  // User hierarchies and their levels; perspectives, their tables and what each shows.
  cat.hierarchies = []; cat.levels = [];
  for (const T of cat.tables) for (const hd of T.def.hierarchies ?? []) {
    const H = { id: id(), table: T, name: hd.name, def: hd };
    cat.hierarchies.push(H);
    for (const ld of hd.levels ?? []) cat.levels.push({ id: id(), hierarchy: H, name: ld.name, ordinal: ld.ordinal,
      column: T.columns.find(x => x.kind !== 'rownumber' && lc(x.name) === lc(ld.column)) ?? null });
  }
  cat.perspectives = []; cat.perspectiveTables = []; cat.perspectiveObjects = [];
  for (const pd of def.perspectives ?? []) {
    const Pe = { id: id(), name: pd.name, def: pd };
    cat.perspectives.push(Pe);
    for (const td of pd.tables ?? []) {
      const T = tableOf(td.name);
      if (!T) continue;
      const PT = { id: id(), perspective: Pe, table: T, includeAll: !!td.includeAll };
      cat.perspectiveTables.push(PT);
      const add = (kind, names, list) => { for (const n of names ?? []) { const o = list.find(x => x.kind !== 'rownumber' && lc(x.name) === lc(n)); if (o) cat.perspectiveObjects.push({ id: id(), kind, pt: PT, object: o }); } };
      add('column', td.columns, T.columns);
      add('measure', td.measures, T.measures);
      add('hierarchy', td.hierarchies, cat.hierarchies.filter(h => h.table === T));
    }
  }
  // Cultures and their translations: each of a table, column, measure, hierarchy, level or
  // perspective found by its names.
  cat.cultures = []; cat.translations = [];
  for (const cd of def.cultures ?? []) {
    const Cu = { id: id(), name: cd.name };
    cat.cultures.push(Cu);
    for (const td of cd.translations ?? []) {
      const T = td.table != null ? tableOf(td.table) : null;
      const named = list => list.find(x => x.kind !== 'rownumber' && lc(x.name) === lc(td.name));
      const H = T && td.hierarchy != null ? cat.hierarchies.find(h => h.table === T && lc(h.name) === lc(td.hierarchy)) : null;
      const o = td.kind === 'table' ? tableOf(td.name) : td.kind === 'column' ? T && named(T.columns) : td.kind === 'measure' ? T && named(T.measures)
        : td.kind === 'hierarchy' ? T && cat.hierarchies.find(h => h.table === T && lc(h.name) === lc(td.name))
        : td.kind === 'level' ? H && cat.levels.find(l => l.hierarchy === H && lc(l.name) === lc(td.name))
        : td.kind === 'perspective' ? cat.perspectives.find(x => lc(x.name) === lc(td.name)) : null;
      if (o) cat.translations.push({ id: id(), culture: Cu, object: o, kind: td.kind, property: td.property, value: td.value });
    }
  }
  cat.calendars = []; cat.calendarGroups = []; cat.calendarRefs = [];
  for (const T of cat.tables) for (const kd of T.def.calendars ?? []) {
    const K = { id: id(), table: T, name: kd.name, def: kd };
    cat.calendars.push(K);
    for (const g of kd.groups ?? []) {
      const G = { id: id(), calendar: K, unit: TIME_UNIT[lc(g.unit ?? '')] ?? 0 };
      cat.calendarGroups.push(G);
      const ref = (name, primary) => {
        const col = T.columns.find(x => x.kind !== 'rownumber' && lc(x.name) === lc(name));
        if (col) cat.calendarRefs.push({ id: id(), group: G, column: col, primary });
      };
      if (g.primary) ref(g.primary, true);
      for (const n of g.associated ?? []) ref(n, false);
      for (const n of g.columns ?? []) ref(n, false);
    }
  }
  catalogs.set(model.tables, cat);
  return cat;
}

const propValue = p => (typeof p.value === 'string' ? p.value : JSON.stringify(p.value, null, 2));

// --- the rows of each function ---------------------------------------------------------------------

const roleTables = (c, cat) => cat.tables.filter(T => c.model.hasTable(T.name));
const shownColumn = (c, col) => !col.col || !c.model.isHidden(col.col);

const tablesRows = (cat) => cat.tables.map(T => ({
  ID: T.id, ModelID: cat.modelId, Name: T.name, DataCategory: T.def.dataCategory ?? null, Description: T.def.description || null,
  IsHidden: !!T.def.hidden, TableStorageID: T.storage, SystemFlags: 0, ShowAsVariationsOnly: false, IsPrivate: false,
  AlternateSourcePrecedence: 0, CalculationGroupID: T.group?.id ?? null, ExcludeFromModelRefresh: false, SystemManaged: false,
}));

const columnType = { data: 1, calculated: 2, rownumber: 3, calctable: 4 };
const columnsRows = cat => cat.columns.map(col => {
  const d = col.def, rn = col.kind === 'rownumber';
  return {
    ID: col.id, TableID: col.table.id, ExplicitName: col.name, InferredName: col.kind === 'calctable' ? sourceOf(col).replace(/^\[|\]$/g, '') : null,
    ExplicitDataType: DATA_TYPE[col.type], InferredDataType: DATA_TYPE[col.type], DataCategory: d.dataCategory ?? null,
    Description: d.description || null, IsHidden: rn || !!d.hidden, State: 1, IsUnique: rn, IsKey: col.isKey, IsNullable: !rn && d.nullable !== false,
    Alignment: 1, TableDetailPosition: -1, IsDefaultLabel: false, IsDefaultImage: false, SummarizeBy: 1, ColumnStorageID: col.storage,
    Type: columnType[col.kind], SourceColumn: col.kind === 'data' || col.kind === 'calctable' ? sourceOf(col) : null,
    Expression: col.kind === 'calculated' ? d.dax : null, FormatString: d.formatString ?? null, IsAvailableInMDX: true,
    SortByColumnID: col.sortBy?.id ?? null, AttributeHierarchyID: col.hierarchy, SystemFlags: 0, KeepUniqueRows: false,
    DisplayOrdinal: 0, DisplayFolder: d.displayFolder ?? null, EncodingHint: 0,
  };
});
const sourceOf = col => (col.kind === 'calctable' ? col.def.source ?? `[${col.name}]` : col.def.source ?? col.name);

// A measure's data type, as the compiler types its expression (none when it does not compile).
function measureType(m, c) {
  if (m.type === undefined) {
    m.type = null;
    try { const t = c.expression(m.text).t; m.type = DATA_TYPE[t] ? t : null; } catch { /* no type */ }
  }
  return m.type;
}

const measuresRows = (cat, c) => cat.measures.map(m => ({
  ID: m.id, TableID: m.table.id, Name: m.name, Description: m.def.description || null, DataType: DATA_TYPE[measureType(m, c)] ?? null, Expression: m.text,
  FormatString: m.def.formatString ?? null, IsHidden: !!m.def.hidden, State: 1, IsSimpleMeasure: false, DisplayFolder: m.def.displayFolder ?? null,
  FormatStringDefinitionID: m.format?.id ?? null,
}));

const relationshipsRows = cat => cat.relationships.map(R => ({
  ID: R.id, ModelID: cat.modelId, Name: R.name, IsActive: R.def.active !== false, Type: 1,
  CrossFilteringBehavior: R.rel.cross === 'both' ? 2 : 1, JoinOnDateBehavior: 1, RelyOnReferentialIntegrity: R.rel.ri,
  FromTableID: R.from?.table.id ?? null, FromColumnID: R.from?.id ?? null, FromCardinality: CARD[R.rel.fromCard] ?? 2,
  ToTableID: R.to?.table.id ?? null, ToColumnID: R.to?.id ?? null, ToCardinality: CARD[R.rel.toCard] ?? 1, State: 1,
  RelationshipStorageID: R.storage, SecurityFilteringBehavior: SECURITY[R.rel.security] ?? 1,
}));

const rolesRows = cat => cat.roles.map(R => ({
  ID: R.id, ModelID: cat.modelId, Name: R.name, Description: R.def.description || null,
  ModelPermission: PERMISSION[lc(R.def.modelPermission ?? 'read')] ?? 2,
}));
const tablePermissionsRows = cat => cat.permissions.map(p => ({
  ID: p.id, RoleID: p.role.id, TableID: p.table.id, FilterExpression: p.filter, State: 1, MetadataPermission: p.hidden ? 1 : 0,
}));
const columnPermissionsRows = cat => cat.columnPermissions.map(cp => ({
  ID: cp.id, TablePermissionID: cp.permission.id, ColumnID: cp.column.id, MetadataPermission: 1,
}));

const groupsRows = cat => cat.tables.filter(T => T.group).map(T => ({ ID: T.group.id, TableID: T.id, Description: null, Precedence: T.group.precedence }));
const itemsRows = cat => cat.items.map(it => ({
  ID: it.id, CalculationGroupID: it.group.id, Name: it.name, Description: null, State: 1, Expression: it.text,
  FormatStringDefinitionID: it.format?.id ?? null, Ordinal: it.ordinal,
}));
const formatStringsRows = cat => [
  ...cat.measures.filter(m => m.format).map(m => ({ ID: m.format.id, ObjectID: m.id, ObjectType: 8, Expression: m.format.text, State: 1 })),
  ...cat.items.filter(it => it.format).map(it => ({ ID: it.format.id, ObjectID: it.id, ObjectType: 47, Expression: it.format.text, State: 1 })),
];

const imported = c => c.options.semantics === 'import';
const partitionsRows = (cat, c) => cat.tables.map(T => {
  // A table of the lake: an entity partition in Direct Lake mode (5, 5), as Power BI's Direct Lake
  // model has it; an Import model's, an M one in import mode (4, 0); a calculated table's (2) and a
  // calculation group's (7) in the default mode.
  const type = T.def.dax != null ? 2 : T.group ? 7 : imported(c) ? 4 : 5;
  return {
    ID: T.partition.id, TableID: T.id, Name: T.partition.name, Description: null, QueryDefinition: T.def.dax ?? null, State: 1,
    Type: type, Mode: { 4: 0, 5: 5 }[type] ?? 2, SystemFlags: 0, RetainDataTillForceCalculate: false,
  };
});

const TIME_UNIT = Object.fromEntries(['', 'year', 'semester', 'semesterofyear', 'quarter', 'quarterofyear', 'quarterofsemester',
  'month', 'monthofyear', 'monthofsemester', 'monthofquarter', 'week', 'weekofyear', 'weekofsemester', 'weekofquarter',
  'weekofmonth', 'date', 'dayofyear', 'dayofsemester', 'dayofquarter', 'dayofmonth', 'dayofweek'].map((u, i) => [u, i]));
const userHierarchiesRows = cat => cat.hierarchies.map(H => ({ ID: H.id, TableID: H.table.id, Name: H.name, Description: H.def.description ?? null,
  IsHidden: !!H.def.hidden, State: 1, DisplayFolder: H.def.displayFolder ?? null, HideMembers: 0 }));
const levelsRows = cat => cat.levels.map(L => ({ ID: L.id, HierarchyID: L.hierarchy.id, Ordinal: L.ordinal, Name: L.name, ColumnID: L.column?.id ?? null }));
// TOM's object types and translated properties, as INFO.OBJECTTRANSLATIONS numbers them.
const OBJECT_TYPE = { table: 3, column: 4, measure: 8, hierarchy: 9, level: 10, perspective: 29 };
const PROPERTY = { caption: 1, description: 2, displayFolder: 3 };
const culturesRows = cat => cat.cultures.map(Cu => ({ ID: Cu.id, ModelID: cat.modelId, Name: Cu.name }));
const translationsRows = cat => cat.translations.map(X => ({ ID: X.id, CultureID: X.culture.id, ObjectID: X.object.id,
  ObjectType: OBJECT_TYPE[X.kind], Property: PROPERTY[X.property], Value: X.value, Altered: false }));
const perspectivesRows = cat => cat.perspectives.map(Pe => ({ ID: Pe.id, ModelID: cat.modelId, Name: Pe.name, Description: Pe.def.description ?? null }));
const perspectiveTablesRows = cat => cat.perspectiveTables.map(PT => ({ ID: PT.id, PerspectiveID: PT.perspective.id, TableID: PT.table.id, IncludeAll: PT.includeAll }));
const perspectiveRows = (kind, key) => cat => cat.perspectiveObjects.filter(o => o.kind === kind).map(o => ({ ID: o.id, PerspectiveTableID: o.pt.id, [key]: o.object.id }));
const calendarsRows = cat => cat.calendars.map(K => ({ ID: K.id, TableID: K.table.id, Name: K.name, Description: K.def.description ?? null }));
const calendarGroupsRows = cat => cat.calendarGroups.map(G => ({ ID: G.id, CalendarID: G.calendar.id, TimeUnit: G.unit }));
const calendarRefsRows = cat => cat.calendarRefs.map(R => ({ ID: R.id, CalendarColumnGroupID: R.group.id, ColumnID: R.column.id, IsPrimaryColumn: R.primary }));
const hierarchiesRows = cat => cat.columns.map(col => ({ ID: col.hierarchy, ColumnID: col.id, State: 1 }));
const propertiesRows = cat => cat.properties.map(p => ({
  ID: p.id, ObjectID: p.column.id, ObjectType: 4, Name: p.name, Type: p.type === 'json' ? 1 : 0, Value: propValue(p),
}));

const modelRows = (cat, c) => {
  const d = c.model.def;
  return [{
    ID: cat.modelId, Name: 'Model', Description: d.description || null, DefaultMode: 0, DefaultDataView: 0, Culture: d.culture ?? 'en-US',
    HasLocalChanges: false, DataSourceDefaultMaxConnections: 10, SourceQueryCulture: d.culture ?? 'en-US', ForceUniqueNames: false,
    DiscourageImplicitMeasures: !!d.discourageImplicitMeasures, DiscourageReportMeasures: false, DataSourceVariablesOverrideBehavior: 0,
    DefaultPowerBIDataSourceVersion: 2, ExcludeAutomaticAggregations: false,
  }];
};

// The INFO.VIEW functions: names for IDs, and words for codes.
const viewTablesRows = (cat, c) => roleTables(c, cat).map(T => ({
  ID: T.id, Name: T.name, Model: c.model.def.name ?? 'Model', DataCategory: T.def.dataCategory ?? 'Regular', Description: T.def.description || null,
  IsHidden: !!T.def.hidden, IsPrivate: false, ShowAsVariationsOnly: false, StorageMode: T.def.dax == null && !T.group && !imported(c) ? 'Direct Lake' : 'Import',
  CalculationGroupPrecedence: T.group?.precedence ?? null, Expression: T.def.dax ?? null, ExcludeFromModelRefresh: false,
}));
const VIEW_TYPE = { data: 'Data', calculated: 'Calculated', rownumber: 'RowNumber', calctable: 'CalculatedTableColumn' };
const viewColumnsRows = (cat, c) => roleTables(c, cat).flatMap(T => T.columns.filter(col => shownColumn(c, col)).map(col => {
  const d = col.def, rn = col.kind === 'rownumber';
  const ext = d.extendedProperties?.length ? `{${d.extendedProperties.map(p => `${JSON.stringify(p.name)}:${propValue(p)}`).join(',')}}` : null;
  return {
    ID: col.id, Name: col.name, Table: T.name, DataType: TYPE_NAME[col.type], DataCategory: d.dataCategory ?? (rn ? 'RowNumber' : 'Regular'),
    Description: d.description || null, IsHidden: rn || !!d.hidden, IsUnique: rn, IsKey: rn ? false : col.isKey, IsNullable: !rn && d.nullable !== false,
    Alignment: 'Default', SummarizeBy: 'Default', Type: VIEW_TYPE[col.kind],
    SourceColumn: col.kind === 'data' ? sourceOf(col) : col.kind === 'calctable' ? col.name : null,
    Expression: col.kind === 'calculated' ? d.dax : null, FormatString: d.formatString ?? null, IsAvailableInMDX: true,
    SortByColumn: col.sortBy?.name ?? null, DisplayFolder: d.displayFolder ?? null, State: 'Ready', ExtendedProperties: ext,
  };
}));
const viewMeasuresRows = (cat, c) => roleTables(c, cat).flatMap(T => T.measures.map(m => ({
  ID: m.id, Name: m.name, Table: T.name, DataType: TYPE_NAME[measureType(m, c)] ?? null, Expression: m.text, FormatString: m.def.formatString ?? null,
  Description: m.def.description || null, IsHidden: !!m.def.hidden, State: 'Valid', DisplayFolder: m.def.displayFolder ?? null,
})));
const viewRelationshipsRows = (cat, c) => cat.relationships.filter(R => R.from && R.to && c.model.hasTable(R.from.table.name) && c.model.hasTable(R.to.table.name)).flatMap(R => {
  const r = R.rel;
  const side = (col, card) => ({ table: col.table.name, column: col.name, card: card === 'one' ? 'One' : 'Many' });
  const row = (a, b) => ({
    ID: R.id, Relationship: `'${a.table}'[${a.column}] ${a.card === 'One' ? '1' : '*'}[${r.cross === 'both' ? '<->' : '<-'}]${b.card === 'One' ? '1' : '*'} '${b.table}'[${b.column}]`,
    Name: R.name, Model: c.model.def.name ?? 'Model', IsActive: r.active, CrossFilteringBehavior: r.cross === 'both' ? 'BothDirections' : 'OneDirection',
    RelyOnReferentialIntegrity: r.ri, FromTable: a.table, FromColumn: a.column, FromCardinality: a.card,
    ToTable: b.table, ToColumn: b.column, ToCardinality: b.card, State: 'Ready',
    SecurityFilteringBehavior: r.security === 'both' ? 'Both' : r.security === 'none' ? 'None' : 'Single', JoinOnDateBehavior: 'DateAndTime',
  });
  const a = side(R.from, r.fromCard), b = side(R.to, r.toCard);
  // A one-to-one relationship is listed both ways round, from its "to" side first (Power BI's
  // order: adv-info-view-relationships).
  return r.fromCard === 'one' && r.toCard === 'one' ? [row(b, a), row(a, b)] : [row(a, b)];
});

// INFO.FUNCTIONS: the functions this compiler knows.
const functionsRows = () => [...new Set([...SCALAR.keys(), ...TABLE.keys(), ...MODIFIERS.keys()])].sort()
  .map(name => ({ FUNCTION_NAME: name, ORIGIN: 3 }));

const catalogRows = (cat, c) => [{ CATALOG_NAME: c.model.def.name ?? 'Model', DESCRIPTION: c.model.def.description || null, COMPATIBILITY_LEVEL: c.model.def.compatibilityLevel ?? null, TYPE: 0 }];
const connectionRows = (cat, c) => [{ PropertyName: 'Catalog', PropertyDescription: 'Catalog', PropertyType: 'string', PropertyAccessType: 'ReadWrite', IsRequired: false, Value: c.model.def.name ?? 'Model' }];

// --- dependencies --------------------------------------------------------------------------------

// What a DAX expression references: [{ type: MEASURE|COLUMN|TABLE|ACTIVE_RELATIONSHIP, table, name }],
// and the tables it scans (an aggregation of a column, an iterator over a table). A column names
// its table where it is a table's filter (ALL, VALUES, a filter of CALCULATE, the dates of a time
// function); RELATED follows the active relationships from the row's table to the column's.
const TABLE_ARGS = new Set(['ALL', 'ALLEXCEPT', 'ALLNOBLANKROW', 'ALLSELECTED', 'REMOVEFILTERS', 'VALUES', 'DISTINCT', 'FILTERS',
  'USERELATIONSHIP', 'CROSSFILTER', 'KEEPFILTERS', 'TREATAS', 'DATESYTD', 'DATESQTD', 'DATESMTD', 'TOTALYTD', 'TOTALQTD', 'TOTALMTD',
  'SAMEPERIODLASTYEAR', 'DATEADD', 'PARALLELPERIOD', 'DATESINPERIOD', 'DATESBETWEEN', 'PREVIOUSDAY', 'PREVIOUSMONTH', 'PREVIOUSQUARTER',
  'PREVIOUSYEAR', 'NEXTDAY', 'NEXTMONTH', 'NEXTQUARTER', 'NEXTYEAR', 'STARTOFMONTH', 'STARTOFQUARTER', 'STARTOFYEAR', 'ENDOFMONTH',
  'ENDOFQUARTER', 'ENDOFYEAR', 'FIRSTDATE', 'LASTDATE', 'OPENINGBALANCEMONTH', 'OPENINGBALANCEQUARTER', 'OPENINGBALANCEYEAR',
  'CLOSINGBALANCEMONTH', 'CLOSINGBALANCEQUARTER', 'CLOSINGBALANCEYEAR', 'DATESWTD', 'TOTALWTD', 'PREVIOUSWEEK', 'NEXTWEEK',
  'STARTOFWEEK', 'ENDOFWEEK', 'OPENINGBALANCEWEEK', 'CLOSINGBALANCEWEEK']);
const COLUMN_SCANS = new Set(['SUM', 'AVERAGE', 'AVERAGEA', 'COUNT', 'COUNTA', 'COUNTBLANK', 'DISTINCTCOUNT', 'DISTINCTCOUNTNOBLANK',
  'PRODUCT', 'MEDIAN', 'STDEV.S', 'STDEV.P', 'VAR.S', 'VAR.P', 'PERCENTILE.INC', 'PERCENTILE.EXC']);
const ITERATORS = new Set(['SUMX', 'AVERAGEX', 'MINX', 'MAXX', 'COUNTX', 'COUNTAX', 'PRODUCTX', 'MEDIANX', 'STDEVX.S', 'STDEVX.P',
  'VARX.S', 'VARX.P', 'CONCATENATEX', 'RANKX', 'FILTER', 'ADDCOLUMNS', 'SELECTCOLUMNS', 'SUMMARIZE', 'GROUPBY', 'GENERATE', 'GENERATEALL',
  'COUNTROWS', 'TOPN', 'PERCENTILEX.INC', 'PERCENTILEX.EXC', 'CALCULATETABLE']);

function references(model, ast, own = null) {
  const refs = new Map(), scans = new Set();
  const add = (type, table, name) => refs.set(`${type}|${lc(table)}|${lc(name)}`, { type, table, name });
  const vars = new Set();
  const column = (table, name) => {
    const t = model.tables.get(lc(table));
    return t?.colMap.get(lc(name)) ?? null;
  };
  const visit = (x, row, asTable) => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { for (const y of x) visit(y, row, asTable); return; }
    switch (x.k) {
      case 'col': {
        const c = x.table ? column(x.table, x.name) : row?.colMap.get(lc(x.name)) && !model.measure(x.name) ? row.colMap.get(lc(x.name)) : null;
        if (c && !c.query) {
          add('COLUMN', c.table.name, c.name);
          if (asTable) add('TABLE', c.table.name, c.table.name);
          return;
        }
        const m = model.measure(x.name);
        if (m) add('MEASURE', m.table.name, m.name);
        return;
      }
      case 'name':
        if (!vars.has(lc(x.name)) && model.tables.has(lc(x.name))) { const t = model.tables.get(lc(x.name)); add('TABLE', t.name, t.name); }
        return;
      case 'var':
        for (const d of x.defs) { visit(d.e, row, false); vars.add(lc(d.name)); }
        visit(x.body, row, asTable);
        return;
      case 'bin': case 'not': case 'in':
        for (const y of [x.l, x.r, x.e, x.set]) visit(y, row, asTable === 'filter' ? 'filter' : false);
        return;
      case 'call': {
        const a = x.args ?? [];
        if (x.fn === 'RELATED' && a[0]?.k === 'col' && a[0].table) {
          const c = column(a[0].table, a[0].name);
          if (c) {
            add('COLUMN', c.table.name, c.name);
            const path = row && model.expand(row, model.state(), null, true).get(c.table.name);
            for (const hop of path ?? []) add('ACTIVE_RELATIONSHIP', hop.rel.from.table.name, hop.rel.name);
            return;
          }
        }
        if (COLUMN_SCANS.has(x.fn) && a[0]?.k === 'col' && a[0].table) {
          const c = column(a[0].table, a[0].name);
          if (c) scans.add(c.table);
        }
        const first = a[0]?.k === 'name' && !vars.has(lc(a[0].name)) ? model.tables.get(lc(a[0].name)) : null;
        if (ITERATORS.has(x.fn) && first) {
          scans.add(first);
          visit(a[0], row, false);
          for (const y of a.slice(1)) visit(y, first, false);
          return;
        }
        if (x.fn === 'CALCULATE' || x.fn === 'CALCULATETABLE') {
          visit(a[0], row, false);
          for (const y of a.slice(1)) visit(y, row, y.k === 'bin' || y.k === 'not' || y.k === 'in' ? 'filter' : false);
          return;
        }
        const tableArgs = TABLE_ARGS.has(x.fn);
        for (const y of a) visit(y, row, tableArgs);
        return;
      }
    }
    for (const [k, v] of Object.entries(x)) if (k !== 'pos' && v && typeof v === 'object') visit(v, row, false);
  };
  if (own) add('TABLE', own.name, own.name);
  visit(ast, own, false);
  return { refs: [...refs.values()], scans };
}

const parse = text => {
  try { return parseExpression(text); } catch { return null; }
};

// Every object of the model with an expression, and what it references.
function dependencyRows(model, cat) {
  const rows = [];
  const db = model.def.name ?? 'Model';
  const push = (type, table, object, expression, ast, own = null) => {
    if (!ast) return;
    const { refs, scans } = references(model, ast, own);
    for (const t of scans) refs.push({ type: 'TABLE', table: t.name, name: t.name });
    const seen = new Set();
    for (const r of refs) {
      const key = `${r.type}|${lc(r.table)}|${lc(r.name)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({ DATABASE_NAME: db, OBJECT_TYPE: type, TABLE: table, OBJECT: object, EXPRESSION: expression,
        REFERENCED_OBJECT_TYPE: r.type, REFERENCED_TABLE: r.table, REFERENCED_OBJECT: r.name, REFERENCED_EXPRESSION: referencedText(model, r) });
    }
  };
  for (const T of cat.tables) {
    if (T.def.dax != null) push('CALC_TABLE', T.name, T.name, T.def.dax, parse(T.def.dax));
    for (const col of T.columns) if (col.kind === 'calculated') push('CALC_COLUMN', T.name, col.name, col.def.dax, parse(col.def.dax), T.t);
    for (const m of T.measures) push('MEASURE', T.name, m.name, m.text, parse(m.text));
  }
  for (const it of cat.items) push('CALCULATION_ITEM', it.group.table.name, it.name, it.text, parse(it.text));
  return rows;
}
function referencedText(model, r) {
  if (r.type === 'MEASURE') return model.measure(r.name)?.text ?? null;
  if (r.type === 'COLUMN') return model.tables.get(lc(r.table))?.colMap.get(lc(r.name))?.expr ?? null;
  return null;
}

// What a query needs to be answered: the measures it names, and through them the columns and
// tables they read (a table scanned with its RowNumber column), and the active relationships
// between a table scanned and the tables of the columns read.
function queryRows(model, text) {
  const q = parseQuery(text);
  const db = model.def.name ?? 'Model';
  const out = new Map();
  const add = (type, table, name) => out.set(`${type}|${lc(table)}|${lc(name)}`, { type, table, name });
  const { refs, scans } = references(model, q);
  const todo = [], done = new Set();
  for (const r of refs) {
    if (r.type === 'MEASURE') todo.push(model.measure(r.name));
    add(r.type, r.table, r.name);
  }
  const scanned = new Set(scans);
  while (todo.length) {
    const m = todo.pop();
    if (!m || done.has(m)) continue;
    done.add(m);
    const ast = parse(m.text);
    if (!ast) continue;
    const got = references(model, ast);
    for (const t of got.scans) scanned.add(t);
    for (const r of got.refs) {
      if (r.type === 'MEASURE') todo.push(model.measure(r.name));
      else add(r.type, r.table, r.name);
    }
  }
  for (const t of scanned) { add('TABLE', t.name, t.name); add('COLUMN', t.name, ROW_NUMBER); }
  const columnTables = new Set([...out.values()].filter(r => r.type === 'COLUMN').map(r => lc(r.table)));
  for (const t of scanned) {
    const reach = model.expand(t, model.state(), null, true);
    for (const [name, path] of reach) {
      if (name === t.name || !columnTables.has(lc(name))) continue;
      for (const hop of path) add('ACTIVE_RELATIONSHIP', hop.rel.from.table.name, hop.rel.name);
    }
  }
  return [...out.values()].map(r => ({ DATABASE_NAME: db, OBJECT_TYPE: 'QUERY', TABLE: null, OBJECT: null, EXPRESSION: null,
    REFERENCED_OBJECT_TYPE: r.type, REFERENCED_TABLE: r.table, REFERENCED_OBJECT: r.name, REFERENCED_EXPRESSION: referencedText(model, r), QUERY: text }));
}

const dependencies = (cat, c, given) => {
  const q = given.find(([k]) => lc(k) === 'query');
  return q ? queryRows(c.model, String(q[1])) : dependencyRows(c.model, cat);
};

// --- the functions -------------------------------------------------------------------------------

const DEPENDENCY = cols('DATABASE_NAME:s OBJECT_TYPE:s TABLE:s OBJECT:s EXPRESSION:s REFERENCED_OBJECT_TYPE:s REFERENCED_TABLE:s REFERENCED_OBJECT:s REFERENCED_EXPRESSION:s QUERY:s');
const UNAVAILABLE = 'The operation cannot be performed because it references an object or property that is unavailable in the current edition of the server or the compatibility level of the database';

// name: [columns, rows (catalog, compiler, restrictions) or none, options]. `restrict`: the
// restriction names, when they are not the columns; `level`: the compatibility level it needs.
const FUNCTIONS = {
  'INFO.MODEL': ['ID:i Name:s Description:s StorageLocation:s DefaultMode:i DefaultDataView:i Culture:s Collation:s ModifiedTime:d StructureModifiedTime:d Version:i HasLocalChanges:b DefaultMeasureID:i DataAccessOptions:s DataSourceDefaultMaxConnections:i SourceQueryCulture:s ForceUniqueNames:b DiscourageImplicitMeasures:b DiscourageReportMeasures:b MAttributes:s DataSourceVariablesOverrideBehavior:i DefaultPowerBIDataSourceVersion:i ExcludeAutomaticAggregations:b AutomaticAggregationOptions:s MaxParallelismPerRefresh:i MaxParallelismPerQuery:i DisableAutoExists:i DirectLakeBehavior:i ValueFilterBehavior:i SelectionExpressionBehavior:i', modelRows],
  'INFO.TABLES': ['ID:i ModelID:i Name:s DataCategory:s Description:s IsHidden:b TableStorageID:i ModifiedTime:d StructureModifiedTime:d SystemFlags:i ShowAsVariationsOnly:b IsPrivate:b DefaultDetailRowsDefinitionID:i AlternateSourcePrecedence:i RefreshPolicyID:i CalculationGroupID:i ExcludeFromModelRefresh:b LineageTag:s SourceLineageTag:s SystemManaged:b', tablesRows],
  'INFO.COLUMNS': ['ID:i TableID:i ExplicitName:s InferredName:s ExplicitDataType:i InferredDataType:i DataCategory:s Description:s IsHidden:b State:i IsUnique:b IsKey:b IsNullable:b Alignment:i TableDetailPosition:i IsDefaultLabel:b IsDefaultImage:b SummarizeBy:i ColumnStorageID:i Type:i SourceColumn:s ColumnOriginID:i Expression:s FormatString:s IsAvailableInMDX:b SortByColumnID:i AttributeHierarchyID:i ModifiedTime:d StructureModifiedTime:d RefreshedTime:d SystemFlags:i KeepUniqueRows:b DisplayOrdinal:i ErrorMessage:s SourceProviderType:s DisplayFolder:s EncodingHint:i RelatedColumnDetailsID:i AlternateOfID:i LineageTag:s SourceLineageTag:s EvaluationBehavior:i', columnsRows],
  'INFO.MEASURES': ['ID:i TableID:i Name:s Description:s DataType:i Expression:s FormatString:s IsHidden:b State:i ModifiedTime:d StructureModifiedTime:d KPIID:i IsSimpleMeasure:b ErrorMessage:s DisplayFolder:s DetailRowsDefinitionID:i DataCategory:s LineageTag:s SourceLineageTag:s FormatStringDefinitionID:i', measuresRows],
  'INFO.RELATIONSHIPS': ['ID:i ModelID:i Name:s IsActive:b Type:i CrossFilteringBehavior:i JoinOnDateBehavior:i RelyOnReferentialIntegrity:b FromTableID:i FromColumnID:i FromCardinality:i ToTableID:i ToColumnID:i ToCardinality:i State:i RelationshipStorageID:i RelationshipStorage2ID:i ModifiedTime:d RefreshedTime:d SecurityFilteringBehavior:i', relationshipsRows],
  'INFO.ROLES': ['ID:i ModelID:i Name:s Description:s ModelPermission:i ModifiedTime:d', rolesRows],
  'INFO.ROLEMEMBERSHIPS': ['ID:i RoleID:i MemberName:s MemberID:s IdentityProvider:s MemberType:i ModifiedTime:d'],
  'INFO.TABLEPERMISSIONS': ['ID:i RoleID:i TableID:i FilterExpression:s ModifiedTime:d State:i ErrorMessage:s MetadataPermission:i', tablePermissionsRows],
  'INFO.COLUMNPERMISSIONS': ['ID:i TablePermissionID:i ColumnID:i ModifiedTime:d MetadataPermission:i', columnPermissionsRows],
  'INFO.CALCULATIONGROUPS': ['ID:i TableID:i Description:s ModifiedTime:d Precedence:i', groupsRows],
  'INFO.CALCULATIONITEMS': ['ID:i CalculationGroupID:i Name:s Description:s State:i ErrorMessage:s Expression:s FormatStringDefinitionID:i Ordinal:i ModifiedTime:d', itemsRows],
  'INFO.FORMATSTRINGDEFINITIONS': ['ID:i ObjectID:i ObjectType:i Expression:s ModifiedTime:d State:i ErrorMessage:s', formatStringsRows],
  'INFO.PARTITIONS': ['ID:i TableID:i Name:s Description:s DataSourceID:i QueryDefinition:s State:i Type:i PartitionStorageID:i Mode:i DataView:i ModifiedTime:d RefreshedTime:d SystemFlags:i ErrorMessage:s RetainDataTillForceCalculate:b RangeStart:d RangeEnd:d RangeGranularity:i RefreshBookmark:s QueryGroupID:i ExpressionSourceID:i MAttributes:s DataCoverageDefinitionID:i SchemaName:s', partitionsRows],
  'INFO.ATTRIBUTEHIERARCHIES': ['ID:i ColumnID:i State:i AttributeHierarchyStorageID:i ModifiedTime:d RefreshedTime:d', hierarchiesRows],
  'INFO.EXTENDEDPROPERTIES': ['ID:i ObjectID:i ObjectType:i Name:s Type:i Value:s ModifiedTime:d', propertiesRows],
  'INFO.ANNOTATIONS': ['ID:i ObjectID:i ObjectType:i Name:s Value:s ModifiedTime:d'],
  'INFO.HIERARCHIES': ['ID:i TableID:i Name:s Description:s IsHidden:b State:i DisplayFolder:s StructureModifiedTime:d ModifiedTime:d RefreshedTime:d HierarchyStorageID:i HideMembers:i LineageTag:s SourceLineageTag:s', userHierarchiesRows],
  'INFO.LEVELS': ['ID:i HierarchyID:i Ordinal:i Name:s Description:s ColumnID:i ModifiedTime:d LineageTag:s SourceLineageTag:s', levelsRows],
  'INFO.KPIS': ['ID:i MeasureID:i Description:s TargetDescription:s TargetExpression:s TargetFormatString:s StatusGraphic:s StatusDescription:s StatusExpression:s TrendGraphic:s TrendDescription:s TrendExpression:s ModifiedTime:d'],
  'INFO.VARIATIONS': ['ID:i ColumnID:i Name:s Description:s RelationshipID:i DefaultHierarchyID:i DefaultColumnID:i IsDefault:b'],
  'INFO.PERSPECTIVES': ['ID:i ModelID:i Name:s Description:s ModifiedTime:d', perspectivesRows],
  'INFO.PERSPECTIVETABLES': ['ID:i PerspectiveID:i TableID:i IncludeAll:b ModifiedTime:d', perspectiveTablesRows],
  'INFO.PERSPECTIVECOLUMNS': ['ID:i PerspectiveTableID:i ColumnID:i ModifiedTime:d', perspectiveRows('column', 'ColumnID')],
  'INFO.PERSPECTIVEMEASURES': ['ID:i PerspectiveTableID:i MeasureID:i ModifiedTime:d', perspectiveRows('measure', 'MeasureID')],
  'INFO.PERSPECTIVEHIERARCHIES': ['ID:i PerspectiveTableID:i HierarchyID:i ModifiedTime:d', perspectiveRows('hierarchy', 'HierarchyID')],
  'INFO.CULTURES': ['ID:i ModelID:i Name:s LinguisticMetadataID:i ModifiedTime:d StructureModifiedTime:d', culturesRows],
  'INFO.OBJECTTRANSLATIONS': ['ID:i CultureID:i ObjectID:i ObjectType:i Property:i Value:s ModifiedTime:d Altered:b', translationsRows],
  'INFO.LINGUISTICMETADATA': ['ID:i CultureID:i Content:s ModifiedTime:d ContentType:i'],
  'INFO.EXPRESSIONS': ['ID:i ModelID:i Name:s Description:s Kind:i Expression:s ModifiedTime:d QueryGroupID:i LineageTag:s SourceLineageTag:s MAttributes:s ExpressionSourceID:i RemoteParameterName:s ParameterValuesColumnID:i'],
  'INFO.QUERYGROUPS': ['ID:i ModelID:i Folder:s Description:s'],
  'INFO.REFRESHPOLICIES': ['ID:i TableID:i PolicyType:i RollingWindowGranularity:i RollingWindowPeriods:i IncrementalGranularity:i IncrementalPeriods:i IncrementalPeriodsOffset:i PollingExpression:s SourceExpression:s Mode:i'],
  'INFO.DATASOURCES': ['ID:i ModelID:i Name:s Description:s Type:i ConnectionString:s Options:s ImpersonationMode:i Account:s Password:s MaxConnections:i Isolation:i Timeout:i Provider:s ModifiedTime:d ConnectionDetails:s Credential:s ContextExpression:s'],
  'INFO.DETAILROWSDEFINITIONS': ['ID:i ObjectID:i ObjectType:i Expression:s ModifiedTime:d State:i ErrorMessage:s'],
  'INFO.ALTERNATEOFDEFINITIONS': ['ID:i ColumnID:i BaseColumnID:i BaseTableID:i Summarization:i ModifiedTime:d'],
  'INFO.DATACOVERAGEDEFINITIONS': ['ID:i PartitionID:i Description:s Expression:s State:i ErrorMessage:s ModifiedTime:d'],
  'INFO.GROUPBYCOLUMNS': ['ID:i RelatedColumnDetailsID:i GroupingColumnID:i ModifiedTime:d'],
  'INFO.RELATEDCOLUMNDETAILS': ['ID:i ColumnID:i ModifiedTime:d'],
  'INFO.CHANGEDPROPERTIES': ['ID:i ObjectID:i ObjectType:i Property:s'],
  'INFO.EXCLUDEDARTIFACTS': ['ID:i ObjectID:i ObjectType:i ArtifactType:i Reference:s'],
  'INFO.CALENDARS': ['ID:i TableID:i Name:s Description:s ModifiedTime:d LineageTag:s SourceLineageTag:s', calendarsRows, { level: 1701 }],
  'INFO.CALENDARCOLUMNGROUPS': ['ID:i CalendarID:i TimeUnit:i ModifiedTime:d', calendarGroupsRows, { level: 1701 }],
  'INFO.CALENDARCOLUMNREFERENCES': ['ID:i CalendarColumnGroupID:i ColumnID:i IsPrimaryColumn:b ModifiedTime:d', calendarRefsRows, { level: 1701 }],
  'INFO.USERDEFINEDFUNCTIONS': ['ID:i ModelID:i Name:s Description:s Expression:s IsHidden:b State:i ErrorMessage:s ModifiedTime:d StructureModifiedTime:d LineageTag:s SourceLineageTag:s', null, { level: 1702 }],
  'INFO.TABLESTORAGES': ['ID:i TableID:i Name:s Version:i Settings:i RIViolationCount:i', null, { storage: true }],
  'INFO.COLUMNSTORAGES': ['ID:i ColumnID:i Name:s StoragePosition:i DictionaryStorageID:i Settings:i ColumnFlags:i Collation:s OrderByColumn:s Locale:i BinaryCharacters:i Statistics_DistinctStates:i Statistics_MinDataID:i Statistics_MaxDataID:i Statistics_OriginalMinSegmentDataID:i Statistics_RLESortOrder:i Statistics_RowCount:i Statistics_HasNulls:b Statistics_RLERuns:i Statistics_OthersRLERuns:i Statistics_Usage:i Statistics_DBType:i Statistics_XMType:i Statistics_CompressionType:i Statistics_CompressionParam:i Statistics_EncodingHint:i', null, { storage: true }],
  'INFO.PARTITIONSTORAGES': ['ID:i PartitionID:i Name:s StoragePosition:i SegmentMapStorageID:i DataVersion:i State:i SegmentCount:i RecordCount:i RecordsPerSegment:i', null, { storage: true }],
  'INFO.COLUMNPARTITIONSTORAGES': ['ID:i ColumnStorageID:i PartitionStorageID:i DataVersion:i State:i SegmentCount:i', null, { storage: true }],
  'INFO.DICTIONARYSTORAGES': ['ID:i ColumnStorageID:i Type:i DataType:i DataVersion:i BaseId:i Magnitude:f LastId:i IsNullable:b IsUnique:b IsOperatingOn32:b DictionaryFlags:i StorageFileID:i Size:i', null, { storage: true }],
  'INFO.SEGMENTSTORAGES': ['ID:i ColumnPartitionStorageID:i SegmentNumber:i RecordCount:i SegmentFlags:i StorageFileID:i BitsCount:i BaseId:i Magnitude:f CompressionType:i UsedSize:i', null, { storage: true }],
  'INFO.SEGMENTMAPSTORAGES': ['ID:i PartitionStorageID:i SegmentCount:i RecordCount:i RecordsPerSegment:i StorageFileID:i', null, { storage: true }],
  'INFO.ATTRIBUTEHIERARCHYSTORAGES': ['ID:i AttributeHierarchyID:i SortOrder:i OptimizationLevel:i MaterializationType:i ColumnPositionToData:i ColumnDataToPosition:i DistinctDataCount:i Mode:i StorageFileID:i', null, { storage: true }],
  'INFO.RELATIONSHIPSTORAGES': ['ID:i RelationshipID:i Name:s Settings:i', null, { storage: true }],
  'INFO.RELATIONSHIPINDEXSTORAGES': ['ID:i RelationshipStorageID:i IndexStorageType:i SegmentCount:i RecordCount:i StorageFileID:i', null, { storage: true }],
  'INFO.HIERARCHYSTORAGES': ['ID:i HierarchyID:i Name:s StoragePosition:i SortOrder:i OptimizationLevel:i MaterializationType:i', null, { storage: true }],
  'INFO.STORAGEFILES': ['ID:i StorageFolderID:i FileName:s Size:i', null, { storage: true }],
  'INFO.STORAGEFOLDERS': ['ID:i Path:s', null, { storage: true }],
  'INFO.STORAGETABLES': ['DATABASE_NAME:s CUBE_NAME:s MEASURE_GROUP_NAME:s DIMENSION_NAME:s TABLE_ID:s TABLE_PARTITIONS_COUNT:i ROWS_COUNT:i RIVIOLATION_COUNT:i', null, { storage: true }],
  'INFO.STORAGETABLECOLUMNS': ['DATABASE_NAME:s CUBE_NAME:s MEASURE_GROUP_NAME:s DIMENSION_NAME:s ATTRIBUTE_NAME:s TABLE_ID:s COLUMN_ID:s COLUMN_TYPE:s COLUMN_ENCODING:i DATATYPE:s DICTIONARY_SIZE:i', null, { storage: true }],
  'INFO.STORAGETABLECOLUMNSEGMENTS': ['DATABASE_NAME:s CUBE_NAME:s MEASURE_GROUP_NAME:s PARTITION_NAME:s DIMENSION_NAME:s TABLE_ID:s COLUMN_ID:s SEGMENT_NUMBER:i TABLE_PARTITION_NUMBER:i RECORDS_COUNT:i ALLOCATED_SIZE:i USED_SIZE:i COMPRESSION_TYPE:s BITS_COUNT:i', null, { storage: true }],
  'INFO.PARQUETFILESTORAGES': ['ID:i PartitionStorageID:i Name:s Path:s RecordCount:i Size:i', null, { storage: true }],
  'INFO.DELTATABLEMETADATASTORAGES': ['ID:i PartitionStorageID:i Version:i Path:s', null, { storage: true }],
  'INFO.GENERALSEGMENTMAPSEGMENTMETADATASTORAGES': ['ID:i SegmentMapStorageID:i SegmentNumber:i RecordCount:i', null, { storage: true }],
  'INFO.CATALOGS': ['CATALOG_NAME:s DESCRIPTION:s ROLES:s DATE_MODIFIED:d COMPATIBILITY_LEVEL:i TYPE:i VERSION:i DATABASE_ID:s DATE_QUERIED:d CURRENTLY_USED:b POPULARITY:f WEIGHTEDPOPULARITY:f CLIENTCACHEREFRESHPOLICY:i', catalogRows],
  'INFO.PROPERTIES': ['PropertyName:s PropertyDescription:s PropertyType:s PropertyAccessType:s IsRequired:b Value:s', connectionRows],
  'INFO.FUNCTIONS': ['FUNCTION_NAME:s DESCRIPTION:s PARAMETER_LIST:s RETURN_TYPE:i ORIGIN:i INTERFACE_NAME:s LIBRARY_NAME:s DLL_NAME:s HELP_FILE:s HELP_CONTEXT:i OBJECT:s CAPTION:s PARAMETERINFO:s DIRECTQUERY_PUSHABLE:i', functionsRows],
  'INFO.CALCDEPENDENCY': [DEPENDENCY, dependencies, { restrict: ['DATABASE_NAME', 'OBJECT_TYPE', 'QUERY'] }],
  'INFO.DEPENDENCIES': [DEPENDENCY, dependencies, { restrict: ['DATABASE_NAME', 'OBJECT_TYPE', 'QUERY'] }],
  'INFO.VIEW.TABLES': ['ID:i Name:s Model:s DataCategory:s Description:s IsHidden:b IsPrivate:b ShowAsVariationsOnly:b StorageMode:s CalculationGroupPrecedence:i Expression:s LineageTag:s SourceLineageTag:s ExcludeFromModelRefresh:b', viewTablesRows, { view: true }],
  'INFO.VIEW.COLUMNS': ['ID:i Name:s Table:s DataType:s DataCategory:s Description:s IsHidden:b IsUnique:b IsKey:b IsNullable:b Alignment:s SummarizeBy:s Type:s SourceColumn:s Expression:s FormatString:s IsAvailableInMDX:b SortByColumn:s DisplayFolder:s State:s ExtendedProperties:s LineageTag:s SourceLineageTag:s', viewColumnsRows, { view: true }],
  'INFO.VIEW.MEASURES': ['ID:i Name:s Table:s DataType:s Expression:s FormatString:s Description:s IsHidden:b State:s DisplayFolder:s KPIID:i DetailRowsExpression:s FormatStringDefinition:s LineageTag:s SourceLineageTag:s DataCategory:s', viewMeasuresRows, { view: true }],
  'INFO.VIEW.RELATIONSHIPS': ['ID:i Relationship:s Name:s Model:s IsActive:b CrossFilteringBehavior:s RelyOnReferentialIntegrity:b FromTable:s FromColumn:s FromCardinality:s ToTable:s ToColumn:s ToCardinality:s State:s SecurityFilteringBehavior:s JoinOnDateBehavior:s', viewRelationshipsRows, { view: true }],
};

// A restriction's value against a row's: numbers as numbers, the rest as text, in any case.
const same = (a, b) => (a == null ? b == null : typeof a === 'number' || typeof b === 'number' ? Number(a) === Number(b) : lc(a) === lc(b));

// The storage views (storage): Power BI's Direct Lake model raises an internal error on them. An Import
// model has none of the lake's own objects (LAKE_ONLY); of its other storage dax-sql knows nothing.
const LAKE_ONLY = new Set(['INFO.PARQUETFILESTORAGES', 'INFO.DELTATABLEMETADATASTORAGES', 'INFO.GENERALSEGMENTMAPSEGMENTMETADATASTORAGES']);
const STORAGE = "An unexpected error occurred (file 'xldc.cpp', line 4012, function 'XLAggImpl_Set<11,1>::Accumulate').";
function infoFunction(name, spec, rowsOf, { view = false, restrict = null, level = 0, storage = false } = {}) {
  const columns = Array.isArray(spec) ? spec : cols(spec);
  return (c, args, env) => {
    if (storage && !(imported(c) && LAKE_ONLY.has(name))) throw semantic(STORAGE);
    if (view && args.length) throw semantic(`Too many arguments were passed to the ${name} function. The maximum argument count for the function is 0.`);
    if (args.length % 2) throw semantic(`The '${name}' function requires an even number of arguments, consisting of pairs of restriction names and their corresponding values.`);
    const roles = [c.options.roles ?? []].flat();
    if (!view && roles.length) throw semantic(`${name}: a member of a role (${roles.join(', ')}) needs to be an administrator to read the metadata of the model`);
    const at = c.model.def.compatibilityLevel;
    if (level && at != null && at < level) throw semantic(`${name}: ${UNAVAILABLE}`);
    const given = [];
    for (let i = 0; i < args.length; i += 2) {
      if (args[i].k !== 'str') throw semantic(`${name}: a restriction name is text, as "Name"`);
      const v = c.scalar(args[i + 1], env);
      if (v.k !== 'lit') throw semantic(`${name}: a restriction value is a constant`);
      const known = restrict ?? columns.map(x => x[0]);
      if (!known.some(k => lc(k) === lc(args[i].v))) throw semantic(`'${args[i].v}' is not a valid restriction name.`);
      given.push([args[i].v, v.v]);
    }
    let rows = rowsOf ? rowsOf(catalog(c.model), c, given) : [];
    for (const [k, v] of given) {
      const col = columns.find(x => lc(x[0]) === lc(k));
      if (col && lc(k) !== 'query') rows = rows.filter(r => same(r[col[0]] ?? null, v));
    }
    return {
      k: 'rows', base: null,
      rows: rows.map(r => columns.map(([n, t]) => ir.lit(r[n] ?? null, t))),
      cols: columns.map(([n, t]) => ({ name: n, lineage: null, t })),
    };
  };
}

export const table = Object.fromEntries(Object.entries(FUNCTIONS).map(([name, [spec, rowsOf, o]]) => [name, infoFunction(name, spec, rowsOf, o)]));

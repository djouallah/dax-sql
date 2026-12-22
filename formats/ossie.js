// An Apache Ossie semantic model (https://github.com/apache/ossie, core-spec 0.3.0.dev0) and
// TMSL, either way, and as dax-sql's model object. Not part of the package: a reader of one
// format. It takes and gives parsed objects; parsing YAML is the caller's.
//   tmslToOssie(bim)    a model.bim as Ossie
//   ossieToTmsl(doc, { onSkip })   the model.bim an Ossie document stands for; doc may be a folder
//                                  of them, { 'path.yaml': doc }, merged as Fabric merges (ossieFolder)
//   ossieToModel(doc, { onSkip })  dax-sql's model object (createCompiler takes it)
// A metric or a field it cannot say in DAX (one in another engine's dialect alone, or SQL beyond
// what dax-sql reads) is left out, not the model refused: onSkip({ kind, name, dataset, why }) hears of each.
// Tables are datasets, columns fields (`sql`: the source column), key columns the primary key,
// relationships relationships, measures the metrics of their table's dataset. A measure or a
// calculated column is in Ossie's portable SQL when it says the same there (ossie-sql.js), and
// in the DAX dialect when not.
//
// The POWER_BI extension (`nonportable_extensions`, its `data` an object) holds only what Ossie has no place for and something needs: what
// changes an answer (a relationship's filter direction, an inactive relationship, a date table,
// a calculation group, a calculated table's DAX, roles, a column that holds no blank), what
// finds the data (the Direct Lake expression), and what a model's user sees (a hidden table, format
// strings, hierarchies, sort-by columns). A column's or a measure's hidden and display folders, and
// a column's summarizeBy, are Ossie's own `extended_metadata` (shown below). Lineage tags,
// annotations and the like go: ossieToTmsl(tmslToOssie(bim)) answers as the bim does, it is not
// the bim. Files written with every TMSL property in the extension read as they always did, and
// so do files of the spec before (`custom_extensions`, its `data` a JSON string).
//
// A dataset's `source` is schema.table, its partition's, unless the caller names its table in
// full (tmslToOssie's `source`, a catalog's name such as lakehouse.schema.table): then
// that name says where the data is, and the partition and the expression it read are not kept.
// Back, such a source is the partition's schema (all of it but the table) and entity.
import { tmslToModel, holdsDax } from './tmsl.js';
import { DaxError } from '../src/errors.js';
import { measureSql, columnSql, parseDax, metricDax, fieldDax, sourceColumnOf, dialectSourceOf, sqlName } from './ossie-sql.js';

const VERSION = '0.3.0.dev0';
// The versions a document may say: the spec's (what tmslToOssie writes) and the draft before it
// (files written then still read). Another is refused: its shape is not this one's (OSI 0.1.1,
// Ossie's release candidate of May 2026 under its earlier name, is a list of semantic_model).
const READS = [VERSION, '0.2.0.dev0'];
// An expression's entries in dialects other than the spec's SQL: `nonportable_dialects` since
// apache/ossie#817 (0.3.0.dev0), `dialects` in files written before it (and in Fabric's 0.2.0.dev0).
export const dialectsOf = e => e?.nonportable_dialects ?? e?.dialects;
// An expression as this version writes it: the entries under `nonportable_dialects`.
const current = e => {
  if (!e || !Array.isArray(e.dialects)) return e;
  const { dialects, ...rest } = e;
  return { ...rest, nonportable_dialects: dialects };
};
const checkVersion = (v, where) => {
  if (READS.includes(String(v))) return;
  const old = String(v).startsWith('0.1') ? ' (OSI 0.1, a list of semantic_model, is an earlier shape of the spec)' : '';
  throw new DaxError(`${where} is Ossie version ${v ?? '(none)'}: dax-sql reads ${READS.join(' and ')}${old}`, { code: 'INPUT' });
};
const VENDOR = 'POWER_BI';
// What Ossie wrote, kept in an `Ossie` annotation so that it comes back as it was written. A
// measure: where it was (its dataset, or null for the model's own; `home`, the table it was put
// on) and, when it was SQL, its expression as written, its datatype and the DAX it was read as.
// A column whose expression tmslToOssie would not write the same: that expression and what it
// was read as (`as`). `placed`: a model's own metric in SQL whose table the extension named.
// While the TMSL is still what was read, the expression is the one written,
// in its dialect, word for word: COUNT stays COUNT, a CASE a CASE, ANSI_SQL ANSI_SQL. Changed
// since (in Power BI, say), it is translated.
const NOTE = 'Ossie';
// A table's key of several columns (Power BI's isKey is of one), as a JSON list of their names.
export const PRIMARY_KEY = 'PrimaryKey';
function fromOssie(ms) {
  const a = (ms.annotations ?? []).find(x => x.name === NOTE);
  try { return a ? JSON.parse(a.value) : null; } catch { return null; }
}
const text = e => (Array.isArray(e) ? e.join('\n') : e);
const lc = s => String(s).toLowerCase();
const TO_OSSIE = { string: 'String', int64: 'Integer', decimal: 'Decimal', double: 'Float', boolean: 'Boolean' };
const TO_TMSL = { String: 'string', Integer: 'int64', Decimal: 'decimal', Float: 'double', Boolean: 'boolean', Date: 'dateTime', Time: 'dateTime', DateTime: 'dateTime', DateTimeTz: 'dateTime' };
const CARDINALITIES = ['ManyToOne', 'OneToMany', 'OneToOne'];
const badDoc = msg => new DaxError(`Ossie: ${msg}`, { code: 'INPUT' });
// A field's datatype as TMSL's: none when it gives none, or says Opaque (a type outside the
// portable ones: not known). A name the spec does not have is an INPUT error, not read as none.
const tmslTypeOf = (f, where) => {
  if (f.datatype == null || f.datatype === 'Opaque') return undefined;
  if (!Object.hasOwn(TO_TMSL, f.datatype)) throw badDoc(`${where}: datatype '${f.datatype}' is none of Ossie's (${[...Object.keys(TO_TMSL), 'Opaque'].join(', ')})`);
  return TO_TMSL[f.datatype];
};
// What the reader goes by, there and of its kind: a document that lacks it is an INPUT error
// naming what, not a TypeError from where it is first read.
const checkSource = d => {
  const s = d.source;
  if (typeof s === 'string') {
    if (!s) throw badDoc(`dataset '${d.name}': no source`);
    return;
  }
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw badDoc(`dataset '${d.name}': no source`);
  if (s.kind !== 'table') throw badDoc(`dataset '${d.name}': unsupported source kind '${s.kind ?? '(none)'}'`);
  if (!Array.isArray(s.identifier) || !s.identifier.length || s.identifier.some(p => typeof p !== 'string' || !p)) {
    throw badDoc(`dataset '${d.name}': table source identifier must be a non-empty list of non-empty strings`);
  }
};
const checkAiContext = (v, where) => {
  if (v == null) return undefined;
  if (typeof v !== 'string' && (typeof v !== 'object' || Array.isArray(v))) {
    throw badDoc(`${where}: ai_context must be a string or an object`);
  }
  return JSON.parse(JSON.stringify(v));
};
const checkShape = doc => {
  if (!Array.isArray(doc.datasets)) throw badDoc('the document has no datasets list');
  checkAiContext(doc.ai_context, 'the document');
  for (const d of doc.datasets) {
    if (typeof d?.name !== 'string' || !d.name) throw badDoc('a dataset has no name');
    checkSource(d);
    checkAiContext(d.ai_context, `dataset '${d.name}'`);
    for (const f of d.fields ?? []) {
      if (typeof f?.name !== 'string' || !f.name) throw badDoc(`dataset '${d.name}': a field has no name`);
      checkAiContext(f.ai_context, `field '${d.name}.${f.name}'`);
    }
    for (const m of d.metrics ?? []) checkAiContext(m?.ai_context, `metric '${d.name}.${m?.name ?? ''}'`);
  }
  for (const m of doc.metrics ?? []) checkAiContext(m?.ai_context, `metric '${m?.name ?? ''}'`);
  for (const r of doc.relationships ?? []) {
    const where = `relationship '${r?.name ?? ''}'`;
    for (const k of ['from', 'to']) if (typeof r?.[k] !== 'string' || !r[k]) throw badDoc(`${where}: no ${k} dataset`);
    for (const k of ['from_columns', 'to_columns']) if (!Array.isArray(r[k]) || !r[k].length) throw badDoc(`${where}: no ${k}`);
    if (r.from_columns.length !== 1 || r.to_columns.length !== 1) throw badDoc(`${where}: TMSL joins one column`);
    if (r.cardinality != null && !CARDINALITIES.includes(r.cardinality)) throw badDoc(`${where}: cardinality '${r.cardinality}' is none of Ossie's (${CARDINALITIES.join(', ')})`);
  }
};
// A TMSL dataType as a field's datatype (a source column columnsOf gives).
const FROM_TMSL = { ...TO_OSSIE, dateTime: 'DateTime' };
// A dateTime column whose format has no time of day is a date.
const datatype = c => (c.dataType === 'dateTime' ? (/[Hhms]/.test(c.formatString ?? 'H') ? 'DateTime' : 'Date') : TO_OSSIE[c.dataType]);

// `data` is JSON: a copy, with nothing undefined in it.
const ext = data => (Object.keys(data).length ? { nonportable_extensions: [{ vendor_name: VENDOR, data: JSON.parse(JSON.stringify(data)) }] } : {});
function powerBi(o) {
  const e = (o.nonportable_extensions ?? o.custom_extensions ?? []).find(x => String(x.vendor_name).toUpperCase() === VENDOR);
  if (!e?.data) return {};
  return typeof e.data === 'string' ? JSON.parse(e.data) : JSON.parse(JSON.stringify(e.data));
}
const optional = (k, v) => (v == null ? {} : { [k]: v });
// The properties of `o` named in `keep` that `when` takes (by default: any value).
const pick = (o, keep, when = v => v != null) => Object.fromEntries(keep.filter(k => when(o[k], k)).map(k => [k, o[k]]));
// Bookkeeping Power BI writes at every level, which no answer and no view depends on.
const NOISE = new Set(['lineageTag', 'sourceLineageTag', 'annotations', 'changedProperties', 'modifiedTime', 'structureModifiedTime', 'refreshedTime']);
const clean = v => (Array.isArray(v) ? v.map(clean)
  : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => !NOISE.has(k)).map(([k, x]) => [k, clean(x)])) : v);

// A table's key: its column whose isKey is set, or the columns its PrimaryKey annotation names.
const primaryKey = t => {
  const note = (t.annotations ?? []).find(a => a.name === PRIMARY_KEY);
  return note ? JSON.parse(note.value) : (t.columns ?? []).filter(c => c.isKey === true).map(c => c.name);
};

const isData = c => !c.type || c.type === 'data';
const entity = t => {
  const p = t.partitions ?? [];
  const s = p[0]?.source;
  return p.length === 1 && (s?.type === 'entity' || (s?.type == null && s?.entityName)) ? p[0] : null;
};
const partitionDefault = p => ({ ...optional('mode', p.mode), ...optional('expressionSource', p.source.expressionSource) });

// What Ossie's core says of how a field or a metric is shown (`extended_metadata`, apache/ossie#287):
// hidden, its display folders (Power BI's `;` puts it in several: each a label, a `\` path one of
// them, not a hierarchy) and a column's summarizeBy as its default aggregation. None changes an answer.
const TO_AGG = { sum: 'sum', average: 'avg', min: 'min', max: 'max', count: 'count', distinctCount: 'count_distinct', none: 'none' };
const FROM_AGG = Object.fromEntries(Object.entries(TO_AGG).map(([k, v]) => [v, k]));
function shown(o) {
  const meta = {};
  if (o.isHidden === true) meta.hidden = true;
  const folders = typeof o.displayFolder === 'string' ? o.displayFolder.split(';').filter(s => s !== '') : [];
  if (folders.length) meta.group_labels = folders;
  if (TO_AGG[o.summarizeBy]) meta.default_aggregation = TO_AGG[o.summarizeBy];
  return Object.keys(meta).length ? { extended_metadata: meta } : {};
}
// Back: the TMSL properties Ossie's core says (the extension, read after, wins).
function unshown(o) {
  const m = o.extended_metadata ?? {};
  return {
    ...(m.hidden === true ? { isHidden: true } : {}),
    ...(Array.isArray(m.group_labels) && m.group_labels.length ? { displayFolder: m.group_labels.join(';') } : {}),
    ...(FROM_AGG[m.default_aggregation] ? { summarizeBy: FROM_AGG[m.default_aggregation] } : {}),
  };
}

function field(c, table) {
  const left = pick(c, ['formatString', 'sortByColumn']);
  if (c.isAvailableInMdx === false) left.isAvailableInMdx = false;
  if (c.isNullable === false) left.isNullable = false;
  const params = (c.extendedProperties ?? []).filter(p => p.name === 'ParameterMetadata');
  if (params.length) left.extendedProperties = clean(params);
  const type = datatype(c);
  if (c.dataType != null && TO_TMSL[type] !== c.dataType) left.dataType = c.dataType;
  let expression;
  if (c.type === 'calculated') {
    const code = text(c.expression);
    const sql = columnSql(parseDax(code), table);
    expression = sql != null ? { sql } : { nonportable_dialects: [{ dialect: 'DAX', expression: code }] };
  } else {
    if (!isData(c)) left.type = c.type;
    expression = { sql: sqlName(c.sourceColumn ?? c.name) };
  }
  const was = fromOssie(c);
  if (was?.expression && JSON.stringify(was.as) === JSON.stringify(readAs(c))) expression = current(was.expression);
  return {
    name: c.name,
    expression,
    ...optional('datatype', type),
    ...optional('description', text(c.description)),
    ...optional('ai_context', was?.ai_context),
    ...shown(c),
    ...ext(left),
  };
}

// What a column was read as: its source column, or its DAX.
const readAs = c => (c.type === 'calculated' ? { expression: text(c.expression) } : { sourceColumn: c.sourceColumn ?? c.name });

function metric(ms, home, sql, modelScoped = false) {
  const left = pick(ms, ['formatString', 'formatStringDefinition']);
  // A measure kept on a table other than the one it reads, or on no dataset.
  if (modelScoped || (sql && lc(sql.table) !== lc(home))) left.table = home;
  const was = fromOssie(ms);
  return {
    name: ms.name,
    expression: sql ? current(sql.expression) ?? { sql: sql.sql } : { nonportable_dialects: [{ dialect: 'DAX', expression: text(ms.expression) ?? '' }] },
    ...optional('description', text(ms.description)),
    ...optional('ai_context', was?.ai_context),
    ...(sql && TO_TMSL[sql.type] ? { datatype: sql.type } : {}),
    ...shown({ isHidden: ms.isHidden, displayFolder: ms.displayFolder }),
    ...ext(left),
  };
}

export function tmslToOssie(bim, name = 'model', { source = () => null } = {}) {
  const m = { ...bim.model, tables: bim.model.tables.map(t => (t.columns?.some(isInternal) ? { ...t, columns: t.columns.filter(c => !isInternal(c)) } : t)) };
  // A table the caller names in full, by its single entity partition: name -> its name.
  const named = new Map(m.tables.map(t => [t, entity(t) ? source(t) ?? null : null]).filter(([, n]) => n));
  // What the translator knows of each table, and every measure (a measure it inlines).
  const tables = new Map(m.tables.map(t => [lc(t.name), {
    name: t.name,
    columns: new Map((t.columns ?? []).filter(c => c.type !== 'rowNumber').map(c => [lc(c.name),
      { name: c.name, type: datatype(c), source: isData(c) ? (c.sourceColumn ?? c.name) : null }])),
  }]));
  const measures = new Map(m.tables.flatMap(t => (t.measures ?? []).map(ms => [lc(ms.name), { ast: parseDax(text(ms.expression) ?? '') }])));

  // The partition most tables have, which a dataset with none of its own reads back as.
  const counts = new Map();
  for (const t of m.tables) {
    const p = !named.has(t) && entity(t);
    if (p) { const k = JSON.stringify(partitionDefault(p)); counts.set(k, (counts.get(k) ?? 0) + 1); }
  }
  const defaultKey = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? '{}';
  const defaults = JSON.parse(defaultKey);
  const ENTITY_KEYS = ['type', 'entityName', 'schemaName', 'expressionSource'];
  const rebuilt = t => {
    const p = entity(t);
    return p && JSON.stringify(partitionDefault(p)) === defaultKey && Object.keys(p.source).every(k => ENTITY_KEYS.includes(k));
  };

  // Each measure on the dataset it reads when it is SQL, on its own table's when it is DAX. A
  // dataset's fields and metrics share its names: a measure named like a column of the dataset
  // it would be on is the model's, in DAX, with its table in the extension. A measure that is
  // not SQL on one dataset, and is made of measures that are (a ratio of two tables' measures):
  // the model's, in SQL, each of them as AGG(dataset.metric).
  const metricsOf = new Map(m.tables.map(t => [lc(t.name), []]));
  const modelMetrics = [];
  // The measures that are a dataset's metric in SQL, which AGG evaluates: name -> where.
  const sqlMetrics = new Map();
  const isSql = (ms, dataset, type) => sqlMetrics.set(lc(ms.name), { dataset: tables.get(lc(dataset)).name, name: ms.name, type });
  const inDax = [];
  for (const t of m.tables) {
    for (const ms of t.measures ?? []) {
      const ast = measures.get(lc(ms.name)).ast;
      let sql = ast && measureSql(ast, tables, measures);
      const was = fromOssie(ms);
      if (was && (was.dataset == null || tables.has(lc(was.dataset)))) {
        const kept = was.expression != null && was.dax === text(ms.expression);
        if (kept) sql = { expression: was.expression, table: was.home, type: was.datatype };
        // The model's own, no longer what was read: its SQL here is a dataset's, names unqualified.
        else if (was.dataset == null) sql = null;
        const at = was.dataset == null ? (kept ? was.home : sql?.table) : was.dataset;
        (was.dataset == null ? modelMetrics : metricsOf.get(lc(was.dataset))).push(metric(ms, t.name, sql, lc(at ?? '') !== lc(t.name) || (kept && was.placed === true)));
        if (sql && was.dataset != null) isSql(ms, was.dataset, sql.type);
        continue;
      }
      if (sql && tables.get(lc(sql.table)).columns.has(lc(ms.name))) sql = null;
      if (sql) {
        metricsOf.get(lc(sql.table)).push(metric(ms, t.name, sql));
        isSql(ms, sql.table, sql.type);
        continue;
      }
      const own = !tables.get(lc(t.name)).columns.has(lc(ms.name));
      const list = own ? metricsOf.get(lc(t.name)) : modelMetrics;
      const written = metric(ms, t.name, null, !own);
      list.push(written);
      if (ast) inDax.push({ ms, home: t.name, ast, list, written });
    }
  }
  for (const { ms, home, ast, list, written } of inDax) {
    const sql = measureSql(ast, tables, measures, name => sqlMetrics.get(lc(name)));
    if (!sql) continue;
    const now = metric(ms, home, sql, true);
    if (list === modelMetrics) list[list.indexOf(written)] = now;
    else { list.splice(list.indexOf(written), 1); modelMetrics.push(now); }
  }
  // The model's metrics in the order of their measures, whichever way each got there.
  const order = new Map(m.tables.flatMap(t => t.measures ?? []).map((ms, i) => [ms.name, i]));
  modelMetrics.sort((a, b) => order.get(a.name) - order.get(b.name));

  const expressionsUsed = new Set();
  if (defaults.expressionSource) expressionsUsed.add(defaults.expressionSource);
  const datasets = m.tables.map(t => {
    const s = t.partitions?.[0]?.source;
    const keys = primaryKey(t);
    const left = {};
    if (t.isHidden === true) left.isHidden = true;
    if (t.dataCategory === 'Time') left.dataCategory = 'Time';
    if (t.calculationGroup) left.calculationGroup = clean(t.calculationGroup);
    if (t.hierarchies?.length) left.hierarchies = clean(t.hierarchies);
    if (t.partitions && !named.has(t) && !rebuilt(t)) {
      left.partitions = clean(t.partitions);
      for (const p of t.partitions) if (p.source?.expressionSource) expressionsUsed.add(p.source.expressionSource);
    }
    const metrics = metricsOf.get(lc(t.name));
    const wasTable = fromOssie(t);
    return {
      name: t.name,
      // The table's name a name of SQL (quoted where it needs to be: "DUID list"), after the
      // schema's path as the partition writes it.
      source: named.get(t) ?? (s?.entityName ? (s.schemaName ? `${s.schemaName}.${sqlName(s.entityName)}` : sqlName(s.entityName)) : sqlName(t.name)),
      ...(keys.length ? { primary_key: keys } : {}),
      ...optional('description', text(t.description)),
      ...optional('ai_context', wasTable?.ai_context),
      fields: (t.columns ?? []).filter(c => c.type !== 'rowNumber').map(c => field(c, tables.get(lc(t.name)))),
      ...(metrics.length ? { metrics } : {}),
      ...ext(left),
    };
  });

  const relationships = m.relationships?.map((r, i) => {
    const left = {};
    if (r.isActive === false) left.isActive = false;
    if (r.crossFilteringBehavior === 'bothDirections') left.crossFilteringBehavior = r.crossFilteringBehavior;
    // One to one is Ossie's OneToOne; many to many it has no value for (kept as Power BI's).
    const oneToOne = r.fromCardinality === 'one' && (r.toCardinality ?? 'one') === 'one';
    if (!oneToOne && r.fromCardinality != null && r.fromCardinality !== 'many') left.fromCardinality = r.fromCardinality;
    if (!oneToOne && r.toCardinality != null && r.toCardinality !== 'one') left.toCardinality = r.toCardinality;
    if (r.relyOnReferentialIntegrity === true) left.relyOnReferentialIntegrity = true;
    if (r.securityFilteringBehavior != null && r.securityFilteringBehavior !== 'oneDirection') left.securityFilteringBehavior = r.securityFilteringBehavior;
    if (r.joinOnDateBehavior != null) left.joinOnDateBehavior = r.joinOnDateBehavior;
    return { name: r.name ?? `rel${i}`, from: r.fromTable, to: r.toTable, from_columns: [r.fromColumn], to_columns: [r.toColumn], ...(oneToOne ? { cardinality: 'OneToOne' } : {}), ...ext(left) };
  });

  // The model's own: how its tables are stored and where (the Direct Lake expression a
  // partition names), and its roles, without their members.
  const model = {};
  // A storage mode is a partition's: with every table named in full, none is kept.
  if (m.defaultMode && m.tables.some(t => t.partitions && !named.has(t))) model.defaultMode = m.defaultMode;
  const expressions = (m.expressions ?? []).filter(e => expressionsUsed.has(e.name));
  if (expressions.length) model.expressions = clean(expressions).map(e => pick(e, ['name', 'kind', 'expression']));
  const roles = (m.roles ?? []).map(r => ({
    name: r.name,
    ...(r.modelPermission && r.modelPermission !== 'read' ? { modelPermission: r.modelPermission } : {}),
    ...(r.tablePermissions?.length ? { tablePermissions: r.tablePermissions.map(p => pick(p, ['name', 'filterExpression', 'metadataPermission', 'columnPermissions'])) } : {}),
  }));
  if (roles.length) model.roles = roles;
  const wasModel = fromOssie(m);
  return {
    version: VERSION,
    name: bim.name ?? name,
    ...optional('description', text(m.description)),
    ...optional('ai_context', wasModel?.ai_context),
    datasets,
    ...(relationships ? { relationships } : {}),
    ...(modelMetrics.length ? { metrics: modelMetrics } : {}),
    ...ext({ ...(Object.keys(model).length ? { model } : {}), ...(Object.keys(defaults).length ? { partition: defaults } : {}) }),
  };
}

const dax = o => dialectsOf(o.expression)?.find(d => d.dialect === 'DAX')?.expression;
// A field's or a metric's SQL: the portable `sql`, or an ANSI_SQL entry (files of earlier drafts
// wrote ANSI_SQL or OSSIE_SQL_2026 under `dialects`; per apache/ossie#868 an OSSIE_SQL_2026 entry
// in `nonportable_dialects` is opaque and never stands in for top-level `sql`).
const sqlOf = o => o.expression?.sql
  ?? o.expression?.dialects?.find(d => d.dialect === 'OSSIE_SQL_2026' || d.dialect === 'ANSI_SQL')?.expression
  ?? o.expression?.nonportable_dialects?.find(d => d.dialect === 'ANSI_SQL')?.expression;
// Back: what the core says, and the extension over it; a property it holds as null is one
// the TMSL did not have.
// A relationship's Power BI sides: its many side from, its one side to. Ossie states its
// cardinality from `from` to `to` (ManyToOne when absent): OneToMany swaps the sides, OneToOne
// is one on both (a cardinality of its own in the Power BI extension wins, as powerBi(r) is
// spread after).
const side = r => {
  const ahead = { fromTable: r.from, fromColumn: r.from_columns[0], toTable: r.to, toColumn: r.to_columns[0] };
  if (r.cardinality === 'OneToMany') return { fromTable: r.to, fromColumn: r.to_columns[0], toTable: r.from, toColumn: r.from_columns[0] };
  if (r.cardinality === 'OneToOne') return { ...ahead, fromCardinality: 'one', toCardinality: 'one' };
  return ahead;
};
const tmsl = (core, extra) => Object.fromEntries(Object.entries({ ...core, ...extra }).filter(([, v]) => v !== null && v !== undefined));
// The last dot of a dotted name that is not inside "quotes", or -1.
function lastDot(name) {
  let at = -1, q = false;
  for (let i = 0; i < name.length; i++) {
    if (name[i] === '"') q = !q;
    else if (name[i] === '.' && !q) at = i;
  }
  return at;
}
const measureDax = (m, dataset, datasets, sourceOf) => {
  const code = dax(m);
  if (code != null) return { dax: code, table: null };
  const sql = sqlOf(m);
  if (sql == null) return { skip: `metric '${m.name}' has no DAX expression and no SQL` };
  try { return metricDax(sql, dataset, datasets, { name: m.name, datatype: m.datatype, sourceOf }); }
  catch (e) { return { skip: `metric '${m.name}' has no DAX expression, and its SQL is beyond what dax-sql reads: ${e.message}` }; }
};

// The source columns a dataset's SQL reads that no field declares (Ossie's Name Resolution: a
// field's names, and a metric's source.column, are columns of the source, not fields): each a
// column of the table the model reads and does not show (`internal` in its note). `taken`: the
// fields' names. `reading(f)` runs f and keeps the columns it asked for, none when it throws.
function undeclared(taken) {
  const names = new Set(taken.map(lc)), bySource = new Map(), columns = [];
  let asked = [];
  return {
    columns,
    of(source, type) {
      const have = bySource.get(lc(source)) ?? asked.find(c => lc(c.sourceColumn) === lc(source));
      if (have) { if (type) have.dataType ??= type; return have; }
      let name = `source.${source}`;
      while (names.has(lc(name))) name = `_${name}`;
      const c = { name, ...(type ? { dataType: type } : {}), isHidden: true, sourceColumn: source, annotations: [{ name: NOTE, value: JSON.stringify({ internal: true }) }] };
      asked.push(c);
      return c;
    },
    reading(f) {
      asked = [];
      const out = f();
      if (!out?.skip) for (const c of asked) { bySource.set(lc(c.sourceColumn), c); columns.push(c); }
      return out;
    },
  };
}
const isInternal = c => fromOssie(c)?.internal === true;

// What a Fabric semantic view leaves to the platform, given by the host (it reads the data and
// knows where the view is):
//   catalog    a source named schema.table alone (or table), with no Direct Lake expression to
//              read it by, is read in this catalog, the lakehouse that holds the view: its schema
//              becomes "catalog"."schema" (dbo when it names none);
//   columnsOf  a dataset with no fields has every column of its source, as
//              columnsOf({ dataset, source }) says: [{ name, type }], the engine's type names
//              (BIGINT, DECIMAL(18,2), TIMESTAMP WITH TIME ZONE…), those a model cannot hold
//              (struct, list, map, binary) left out and said to onSkip; null when not known. With
//              none, the table has its key and relationship columns, as text, so the model holds.
// It is called as the document is read: the host reads the columns first (ossieSources lists
// what it will be asked).
//   as         'fabric': a Fabric semantic view's folder (or document) read as the model Fabric's
//              Publish makes of it, leniently (fabricView below); not given: as the spec says.
export function ossieToTmsl(doc, { onSkip = () => {}, catalog = null, columnsOf = null, as = null } = {}) {
  if (catalog != null && typeof catalog !== 'string') throw new DaxError('ossieToTmsl: catalog is a text', { code: 'INPUT' });
  if (columnsOf != null && typeof columnsOf !== 'function') throw new DaxError('ossieToTmsl: columnsOf is a function ({ dataset, source }) => [{ name, type }]', { code: 'INPUT' });
  if (checkAs('ossieToTmsl', as)) return fabricView(doc, { onSkip, catalog, columnsOf });
  if (isFolder(doc)) doc = ossieFolder(doc);
  else checkVersion(doc?.version, 'the document');
  checkShape(doc);
  // `partition`: the one a dataset with none of its own has. The rest is the TMSL's.
  const { model: modelExtra = {}, partition: defaults = {}, ...docExtra } = powerBi(doc);
  // A dataset with no fields has its source's (columnsOf): for its table and for its metrics alike.
  const datasets = doc.datasets.map(d => (d.fields?.length ? d : { ...d, fields: sourceFields(d, doc, columnsOf, onSkip, catalog) }));
  const internals = new Map(datasets.map(d => [d.name, undeclared((d.fields ?? []).map(f => f.name))]));
  const sourceOf = (dataset, column, type) => internals.get(dataset).of(column, type);
  const tables = datasets.map(d => {
    const keys = new Set(d.primary_key ?? []);
    const extra = powerBi(d);
    let schema, entityName, partCount;
    if (typeof d.source === 'object') {
      const parts = d.source.identifier;
      partCount = parts.length;
      entityName = parts.at(-1);
      schema = parts.length > 1 ? parts.slice(0, -1).map(p => (/[."\s]/.test(p) ? quoteName(p) : p)).join('.') : null;
    } else {
      const dot = lastDot(d.source);
      [schema, entityName] = dot < 0 ? [null, d.source] : [d.source.slice(0, dot), d.source.slice(dot + 1)];
      partCount = dot < 0 ? 1 : lastDot(schema) < 0 ? 2 : 3;
      // TMSL's entityName is the table's name itself: "DUID list" is DUID list.
      entityName = unquoteName(entityName);
    }
    // A source named in full says where it is: the model's partition is for schema.table.
    const own = partCount < 3 ? defaults : {};
    if (catalog != null && !own.expressionSource && partCount < 3) {
      schema = `${quoteName(catalog)}.${schema?.startsWith('"') ? schema : quoteName(schema ?? 'dbo')}`;
    }
    // A field is a source column when its SQL is one (a file of an earlier draft wrote it as
    // it was, in ANSI_SQL, quoted or not), and a calculated column when its SQL is more.
    const fields = (d.fields ?? []).map(f => {
      const e = powerBi(f), code = dax(f), sql = sqlOf(f);
      const source = code != null ? null : f.expression?.sql != null ? sourceColumnOf(sql) : dialectSourceOf(sql);
      return { f, e, code, sql, source };
    });
    const dataColumns = fields.filter(x => x.source != null && !x.e.type).map(x => ({ name: x.f.name, source: x.source }));
    const columns = fields.flatMap(({ f, e, code, sql, source }) => {
      let def;
      if (code != null) def = { type: 'calculated', expression: code };
      else if (source != null || e.type) def = { sourceColumn: source ?? sql };
      else if (sql == null) {
        onSkip({ kind: 'field', name: f.name, dataset: d.name, why: `field '${d.name}.${f.name}' has no DAX expression and no SQL` });
        return [];
      } else {
        try { def = { type: 'calculated', expression: internals.get(d.name).reading(() => fieldDax(sql, d.name, dataColumns, d.primary_key, sourceOf)) }; }
        catch (err) {
          onSkip({ kind: 'field', name: f.name, dataset: d.name, why: `field '${d.name}.${f.name}': its SQL is beyond what dax-sql reads: ${err.message}` });
          return [];
        }
      }
      // An expression tmslToOssie writes the same needs nothing kept: a source column's `sql`,
      // or DAX alone.
      const same = def.sourceColumn != null && !e.type ? f.expression?.sql === sqlName(def.sourceColumn) && !dialectsOf(f.expression)
        : code != null && Object.keys(f.expression).length === 1 && dialectsOf(f.expression)?.length === 1;
      const col = tmsl({ name: f.name, description: f.description, dataType: tmslTypeOf(f, `field '${d.name}.${f.name}'`), ...def }, {});
      const fieldAi = checkAiContext(f.ai_context, `field '${d.name}.${f.name}'`);
      const note = (!same || fieldAi !== undefined)
        ? { ...(same ? {} : { expression: f.expression, as: readAs(col) }), ...(fieldAi !== undefined ? { ai_context: fieldAi } : {}) }
        : null;
      const colNotes = note ? [...(e.annotations ?? []).filter(a => a.name !== NOTE), { name: NOTE, value: JSON.stringify(note) }] : null;
      const colExtra = colNotes ? Object.fromEntries(Object.entries(e).filter(([k]) => k !== 'annotations')) : e;
      return [tmsl({
        ...col,
        ...unshown(f),
        // A key of one column is the column's isKey; Power BI has no key of several (a table's
        // annotation PrimaryKey says it, for dax-sql and the way back).
        ...(keys.size === 1 && keys.has(f.name) ? { isKey: true } : {}),
        ...(colNotes ? { annotations: colNotes } : {}),
      }, colExtra)];
    });
    const partition = { name: d.name, ...(own.mode ? { mode: own.mode } : {}),
      source: tmsl({ type: 'entity', entityName, schemaName: schema, expressionSource: own.expressionSource }, {}) };
    const datasetAi = checkAiContext(d.ai_context, `dataset '${d.name}'`);
    const keyNote = keys.size > 1 ? [{ name: PRIMARY_KEY, value: JSON.stringify([...keys]) }] : [];
    const aiNote = datasetAi !== undefined ? [{ name: NOTE, value: JSON.stringify({ ai_context: datasetAi }) }] : [];
    const tableNotes = [...keyNote, ...aiNote];
    return tmsl({
      name: d.name,
      description: d.description,
      columns,
      ...(extra.partitions ? {} : { partitions: [partition] }),
      ...(tableNotes.length ? { annotations: [...(extra.annotations ?? []).filter(a => !(aiNote.length && a.name === NOTE)), ...tableNotes] } : {}),
    }, tableNotes.length ? Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'annotations')) : extra);
  });
  const byName = new Map(tables.map(t => [t.name.toLowerCase(), t]));
  const place = (m, table, code, dataset, window = null) => {
    const home = table == null ? tables[0] : byName.get(String(table).toLowerCase());
    if (!home) throw badDoc(`metric '${m.name}': the model has no table '${table}'`);
    const { table: named, ...extra } = powerBi(m);
    // Its SQL, kept to write back: alone, it was read as DAX; beside a DAX, the DAX is read.
    const sql = sqlOf(m);
    const metricAi = checkAiContext(m.ai_context, `metric '${m.name}'`);
    const was = { dataset, home: home.name, ...(sql != null ? { expression: m.expression, dax: code, ...optional('datatype', m.datatype), ...(window ? { window } : {}) } : {}),
      ...(sql != null && dataset == null && named != null ? { placed: true } : {}),
      ...(metricAi !== undefined ? { ai_context: metricAi } : {}) };
    extra.annotations = [...(extra.annotations ?? []).filter(a => a.name !== NOTE), { name: NOTE, value: JSON.stringify(was) }];
    const { summarizeBy, ...seen } = unshown(m);
    (home.measures ??= []).push(tmsl({ name: m.name, description: m.description, expression: code, ...seen }, extra));
  };
  for (const d of datasets) {
    for (const m of d.metrics ?? []) {
      const { dax: code, window, skip } = internals.get(d.name).reading(() => measureDax(m, d, datasets, sourceOf));
      if (skip) onSkip({ kind: 'metric', name: m.name, dataset: d.name, why: skip });
      else place(m, powerBi(m).table ?? d.name, code, d.name, window);
    }
  }
  for (const m of doc.metrics ?? []) {
    const { dax: code, table, window, skip } = measureDax(m, null, datasets);
    if (skip) onSkip({ kind: 'metric', name: m.name, dataset: null, why: skip });
    else place(m, powerBi(m).table ?? table, code, null, window);
  }
  for (const t of tables) t.columns.push(...internals.get(t.name).columns);
  const relationships = doc.relationships?.map(r => tmsl({ name: r.name, ...side(r) }, powerBi(r)));
  const aiContext = checkAiContext(doc.ai_context, 'the document');
  // A document with no DAX in it says so: its text compares as SQL's, not Power BI's (holdsDax).
  const note = { ...(aiContext !== undefined ? { ai_context: aiContext } : {}), ...(holdsDax({ ...modelExtra, tables }) ? {} : { sqlOnly: true }) };
  const modelMeta = Object.keys(note).length
    ? { ...modelExtra, annotations: [...(modelExtra.annotations ?? []).filter(a => a.name !== NOTE), { name: NOTE, value: JSON.stringify(note) }] }
    : modelExtra;
  // A Power BI model (V3), which Power BI imports from JSON, unless the extension says otherwise.
  return tmsl({
    name: doc.name,
    compatibilityLevel: 1604,
    ...docExtra,
    model: tmsl({ culture: 'en-US', defaultPowerBIDataSourceVersion: 'powerBI_V3', description: doc.description, tables, relationships }, modelMeta),
  }, {});
}

export const ossieToModel = (doc, opts) => tmslToModel(ossieToTmsl(doc, opts));

const quoteName = s => `"${String(s).replace(/"/g, '""')}"`;
const unquoteName = s => (/^"(?:[^"]|"")*"$/.test(s) ? s.slice(1, -1).replace(/""/g, '"') : s);

// The datasets of a document (or folder) whose columns ossieToTmsl will ask columnsOf: those with
// no fields, [{ dataset, source, catalog, schema, entity }], so a host reads their columns first.
// With `as: 'fabric'`, every dataset the view keeps (Fabric's model has each source table's
// columns). catalog, schema and entity are where the table is, as ossieToTmsl places it, each a
// name unquoted: the source named in full (lakehouse.schema.table), else the `catalog` option
// for a schema.table or a table alone (schema dbo) that no Direct Lake expression reads, else
// catalog null (the host's to say: unplacedTables).
export function ossieSources(doc, { as = null, catalog = null } = {}) {
  if (catalog != null && typeof catalog !== 'string') throw new DaxError('ossieSources: catalog is a text', { code: 'INPUT' });
  if (checkAs('ossieSources', as)) return fabricMerge(doc, () => {}).datasets.map(d => fabricPlace(d, catalog));
  if (isFolder(doc)) doc = ossieFolder(doc);
  return (doc.datasets ?? []).filter(d => !d.fields?.length).map(d => placeOf(d, doc, catalog));
}
// Where a dataset's table is, as ossieToTmsl places it (ossieSources'): what columnsOf is asked.
function placeOf(d, doc, catalog) {
  const parts = sourceParts(d.source);
  const entity = parts.at(-1), schema = parts.length > 1 ? parts.at(-2) : 'dbo';
  const named = parts.length > 2 ? parts.slice(0, -2).join('.') : null;
  const viaExpression = !!powerBi(doc).partition?.expressionSource;
  return { dataset: d.name, source: d.source, catalog: named ?? (viaExpression ? null : catalog ?? null), schema, entity };
}
const fabricPlace = (d, catalog) => {
  const [schema, entity] = fabricSource(d);
  return { dataset: d.name, source: d.source, catalog: catalog ?? null, schema, entity };
};
// A source's names: an object's identifier parts, or a string split at dots outside "quotes", each unquoted.
function sourceParts(source) {
  if (source && typeof source === 'object' && Array.isArray(source.identifier)) return source.identifier.slice();
  const out = [];
  let rest = String(source ?? '');
  for (let at = lastDot(rest); at >= 0; at = lastDot(rest)) { out.unshift(unquoteName(rest.slice(at + 1))); rest = rest.slice(0, at); }
  out.unshift(unquoteName(rest));
  return out;
}

const checkAs = (what, as) => {
  if (as != null && as !== 'fabric') throw new DaxError(`${what}: as is 'fabric' or not given`, { code: 'INPUT' });
  return as === 'fabric';
};

// A Fabric semantic view read as the model Fabric's Publish makes of it (ossieToTmsl's
// `as: 'fabric'`). Its files are of version 0.2.0.dev0 (what Publish reads) or 0.3.0.dev0, any
// other an error naming the file. They are merged leniently: what Publish refuses but a model can
// do without is left out and said to onSkip({ kind, name, file, path, why }), `path` where it is
// in its file's document (['datasets', 2, 'source']): the second of a name given twice in any
// case, a dataset whose source is not schema.table, a relationship of more than one column a side
// or to a dataset left out, a metric named as a dataset or with no DAX dialect, a dataset's own
// metrics. Each dataset is a Direct Lake table of the catalog with its source table's columns
// (columnsOf; none is an error naming the dataset), every relationship active, and the DAX
// metrics in a table of their own, Metrics, as the model Publish creates has them.
export const FABRIC_VERSIONS = ['0.2.0.dev0', '0.3.0.dev0'];
export const FABRIC_METRICS = 'Metrics';
// What Fabric's Publish reads (learn.microsoft.com, fabric/fundamentals/semantic-views-yaml-reference,
// and tried): files of one version; the dialect names it knows, of which it publishes `reads`
// and leaves the rest out with a warning, any other name (OSSIE_SQL_2026 too, tried 2026-11-19:
// OSSIE_MODEL_DESERIALIZATION_FAILED) refusing the whole view.
const PUBLISH = { version: '0.2.0.dev0', dialects: ['DAX', 'ANSI_SQL', 'SNOWFLAKE', 'MDX', 'TABLEAU', 'DATABRICKS', 'MAQL', 'BIGQUERY'], reads: ['DAX'] };

// What this reader is written for, for a host to say or check (DESIGN.md, Contract):
//   version   the spec's version tmslToOssie writes;
//   commit    the apache/ossie commit it was last checked against (ossie.yml checks Ossie's main
//             every day and says the core-spec commits since this one: a dev version moves);
//   reads     the versions ossieToTmsl reads (fabric: those of a Fabric semantic view, as 'fabric');
//   dialects  the expression dialects it evaluates (reads) and writes, and the spec's own SQL
//             (standard); an expression in another is kept as written, both ways, and read in DAX
//             only where one is beside it;
//   publish   what Fabric's Publish reads (PUBLISH above): its version, the dialect names it knows
//             and those of them it publishes (fabricRefusals checks a view against them).
const freeze = xs => Object.freeze([...xs]);
export const OSSIE = Object.freeze({
  version: VERSION,
  commit: 'fe4af51f8f33f5d9936db7256e81eb1b29fb37bd',
  reads: freeze(READS),
  fabric: freeze(FABRIC_VERSIONS),
  dialects: Object.freeze({ reads: freeze(['DAX', 'OSSIE_SQL_2026', 'ANSI_SQL']), writes: freeze(['DAX', 'OSSIE_SQL_2026']), standard: 'OSSIE_SQL_2026' }),
  publish: Object.freeze({ version: PUBLISH.version, dialects: freeze(PUBLISH.dialects), reads: freeze(PUBLISH.reads) }),
});
const fabricSource = d => {
  const parts = typeof d?.source === 'string' ? d.source.split('.') : [];
  return parts.length === 2 && parts.every(p => p.trim()) ? parts : null;
};
const fabricBad = msg => new DaxError(`Fabric semantic view: ${msg}`, { code: 'INPUT' });
// A view's files, [[file, doc]] by path (its .yaml files), or one document.
function fabricFiles(input) {
  const files = input !== null && typeof input === 'object' && !Array.isArray(input) && 'datasets' in input
    ? [['the document', input]]
    : Object.entries(input !== null && typeof input === 'object' ? input : {}).filter(([p]) => /\.yaml$/i.test(p))
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (!files.length) throw fabricBad('no .yaml file in its folder');
  for (const [file, doc] of files) {
    if (typeof doc === 'string') throw fabricBad(`${file} is text: parse its YAML first (the reader takes parsed documents)`);
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw fabricBad(`${file} is not an Ossie document`);
    for (const key of ['datasets', 'relationships', 'metrics']) {
      if (doc[key] != null && !Array.isArray(doc[key])) throw fabricBad(`${file}: ${key} is not a list`);
    }
  }
  return files;
}
const LIST_OF = { dataset: 'datasets', relationship: 'relationships', metric: 'metrics' };
function fabricMerge(input, onSkip) {
  const files = fabricFiles(input);
  const all = { datasets: [], relationships: [], metrics: [] };
  let name = null, description = null, aiContext;
  for (const [file, doc] of files) {
    if (!FABRIC_VERSIONS.includes(String(doc.version))) {
      throw fabricBad(`${file} is version ${doc.version ?? '(none)'}: a Fabric semantic view is ${FABRIC_VERSIONS.join(' or ')}`);
    }
    name ??= doc.name ?? null;
    description ??= doc.description ?? null;
    if (aiContext === undefined && doc.ai_context != null) aiContext = checkAiContext(doc.ai_context, file);
    for (const key of Object.keys(all)) all[key].push(...(doc[key] ?? []).map((x, i) => ({ x, file, i })));
  }
  // Said to onSkip, at its path in its file (below the item: `at`); false, whatever onSkip returns.
  const skip = (kind, { x, file, i }, why, at = []) => {
    onSkip({ kind, name: x?.name ?? null, file, path: [LIST_OF[kind], i, ...at], why: `${kind} '${x?.name}': ${why}` });
    return false;
  };
  // Each name once, in any case: the first kept.
  const once = (kind, list) => {
    const seen = new Map();
    return list.filter(it => {
      if (!it.x || typeof it.x !== 'object' || it.x.name == null) return skip(kind, it, 'it has no name');
      const k = lc(it.x.name);
      if (seen.has(k)) return skip(kind, it, `it is named a second time (first in ${seen.get(k)})`, ['name']);
      seen.set(k, it.file);
      return true;
    });
  };
  const datasets = once('dataset', all.datasets).filter(it => fabricSource(it.x)
    || skip('dataset', it, `its source ${JSON.stringify(it.x.source ?? null)} is not schema.table`, ['source']));
  for (const it of datasets) {
    (Array.isArray(it.x.metrics) ? it.x.metrics : []).forEach((m, j) => onSkip({ kind: 'metric', name: m?.name ?? null, file: it.file,
      path: ['datasets', it.i, 'metrics', j], why: `metric '${m?.name}' of the dataset '${it.x.name}': a Fabric semantic view's metrics are the view's` }));
  }
  const kept = new Map(datasets.map(({ x }) => [lc(x.name), x]));
  const one = c => Array.isArray(c) && c.length === 1;
  const relationships = once('relationship', all.relationships).filter(it => {
    const r = it.x;
    const wide = ['from_columns', 'to_columns'].find(k => !one(r[k]));
    if (wide) return skip('relationship', it, 'it joins more than one column on a side', [wide]);
    const lost = ['from', 'to'].find(k => !kept.has(lc(r[k])));
    if (lost) return skip('relationship', it, `its dataset '${r[lost]}' is left out or not in the view`, [lost]);
    return true;
  });
  const metrics = once('metric', all.metrics).flatMap(it => {
    if (kept.has(lc(it.x.name))) return skip('metric', it, 'a dataset has its name', ['name']), [];
    const d = (Array.isArray(dialectsOf(it.x.expression)) ? dialectsOf(it.x.expression) : [])
      .find(e => lc(e?.dialect) === 'dax' && String(text(e?.expression) ?? '').trim());
    if (!d) return skip('metric', it, 'it has no DAX dialect (Fabric leaves it out too)', ['expression']), [];
    return [{ m: it.x, dax: String(text(d.expression)) }];
  });
  return { name, description, aiContext, datasets: datasets.map(({ x }) => x), relationships: relationships.map(({ x }) => x), metrics, kept };
}

// What Fabric's Publish refuses in a semantic view, by where it is: [{ file, path, why }], `path`
// in that file's parsed document (['datasets', 2, 'source'], ['metrics', 0, 'expression',
// 'dialects', 1, 'dialect'], ['nonportable_extensions']), so a host marks those lines of its
// YAML. Every rule, those that change no model too: a version other than OSSIE.publish.version;
// an empty datasets or dialects list; a dataset whose source is not schema.table; a dataset,
// relationship or metric named a second time in any case, across the files; a relationship of
// more than one column a side, to a dataset not in the view or left out, or with a description;
// a metric named as a dataset; a dialect name Publish does not know; any nonportable_extensions
// (Ossie 0.3's, where 0.2.0.dev0 has custom_extensions). The input is ossieToTmsl's: a folder
// { 'path.yaml': doc } or one document, parsed. An empty list: Publish refuses none of it.
export function fabricRefusals(input) {
  const files = fabricFiles(input);
  const out = [];
  const say = (file, path, why) => out.push({ file, path, why });
  const names = { datasets: new Map(), relationships: new Map(), metrics: new Map() };
  const items = key => files.flatMap(([file, doc]) => (doc[key] ?? []).map((x, i) => ({ x, file, i })));
  for (const [file, doc] of files) {
    if (String(doc.version) !== PUBLISH.version) say(file, ['version'], `Fabric's Publish reads version ${PUBLISH.version} only, not ${doc.version ?? '(none)'}`);
    if (Array.isArray(doc.datasets) && !doc.datasets.length) say(file, ['datasets'], "Fabric's Publish refuses an empty datasets list");
    // Anywhere in the document: an expression's dialects, the extensions.
    const walk = (v, path) => {
      if (Array.isArray(v)) return v.forEach((y, i) => walk(y, [...path, i]));
      if (!v || typeof v !== 'object') return;
      for (const [k, y] of Object.entries(v)) {
        const at = [...path, k];
        if (k === 'nonportable_extensions') { say(file, at, "nonportable_extensions is Ossie 0.3's: Fabric's Publish reads 0.2.0.dev0, whose key is custom_extensions"); continue; }
        if (k === 'dialects' && Array.isArray(y)) {
          if (!y.length) say(file, at, "Fabric's Publish refuses an empty dialects list");
          y.forEach((e, i) => {
            const d = e?.dialect;
            if (d != null && !PUBLISH.dialects.includes(String(d).toUpperCase())) {
              say(file, [...at, i, 'dialect'], `Fabric's Publish knows no dialect ${d}, and refuses the view: write it as DAX, or as one Publish leaves out (${PUBLISH.dialects.filter(n => !PUBLISH.reads.includes(n)).join(', ')})`);
            }
          });
        }
        walk(y, at);
      }
    };
    walk(doc, []);
  }
  // A name given twice, in any case and in whichever file: the first is kept.
  for (const [key, seen] of Object.entries(names)) {
    for (const { x, file, i } of items(key)) {
      if (x?.name == null) continue;
      const k = lc(x.name);
      if (seen.has(k)) say(file, [key, i, 'name'], `a ${key.replace(/s$/, '')} named ${x.name} is in the view already (${seen.get(k)}), whatever its case: Fabric's Publish refuses a name given twice`);
      else seen.set(k, file);
    }
  }
  for (const { x, file, i } of items('datasets')) {
    if (x && typeof x === 'object' && !fabricSource(x)) say(file, ['datasets', i, 'source'], "a dataset's source is schema.table, such as dbo.sales: Fabric's Publish reads no other");
  }
  const kept = new Set(items('datasets').filter(({ x }) => fabricSource(x)).map(({ x }) => lc(x.name)));
  for (const { x: r, file, i } of items('relationships')) {
    if (!r || typeof r !== 'object') continue;
    for (const k of ['from_columns', 'to_columns']) {
      if (Array.isArray(r[k]) && r[k].length > 1) say(file, ['relationships', i, k], "Fabric's Publish takes one column a side: a relationship on more columns is refused");
    }
    for (const k of ['from', 'to']) {
      if (r[k] != null && !kept.has(lc(r[k]))) say(file, ['relationships', i, k], `the dataset ${r[k]} is not in the view, or is refused: Fabric's Publish refuses a relationship to it`);
    }
    if (r.description != null) say(file, ['relationships', i, 'description'], "Fabric's Publish refuses a relationship's description");
  }
  const datasetNames = new Set(items('datasets').filter(({ x }) => x?.name != null).map(({ x }) => lc(x.name)));
  for (const { x: m, file, i } of items('metrics')) {
    if (m?.name != null && datasetNames.has(lc(m.name))) say(file, ['metrics', i, 'name'], `the metric ${m.name} has a dataset's name: Fabric's Publish refuses it`);
  }
  return out;
}
function fabricView(input, { onSkip, catalog, columnsOf }) {
  if (typeof columnsOf !== 'function') {
    throw new DaxError("ossieToTmsl: as 'fabric' reads each dataset's columns by columnsOf ({ dataset, source }) => [{ name, type }]", { code: 'INPUT' });
  }
  const view = fabricMerge(input, onSkip);
  if (view.metrics.length && view.kept.has(lc(FABRIC_METRICS))) {
    throw new DaxError(`Fabric semantic view: a dataset is named ${FABRIC_METRICS}, the table Fabric's model holds the metrics in`, { code: 'INPUT' });
  }
  const tables = view.datasets.map(d => {
    const [schema, entityName] = fabricSource(d);
    const read = columnsOf(fabricPlace(d, catalog));
    const columns = (Array.isArray(read) ? read : []).flatMap(c => {
      const dataType = tmslType(c?.type);
      if (c?.name && dataType) return [{ name: String(c.name), dataType, sourceColumn: String(c.name) }];
      onSkip({ kind: 'field', name: c?.name ?? null, file: null, why: `field '${d.name}.${c?.name}': a column of type ${c?.type}, which a model cannot hold` });
      return [];
    });
    if (!columns.length) {
      throw new DaxError(`Fabric semantic view: the dataset ${d.name}: its source ${d.source} is no table, or has no column a model can hold`, { code: 'INPUT' });
    }
    const schemaName = catalog != null ? `${quoteName(catalog)}.${quoteName(schema)}` : schema;
    const datasetAi = checkAiContext(d.ai_context, `dataset '${d.name}'`);
    return tmsl({ name: d.name, description: d.description, columns,
      ...(datasetAi !== undefined ? { annotations: [{ name: NOTE, value: JSON.stringify({ ai_context: datasetAi }) }] } : {}),
      partitions: [{ name: d.name, mode: 'directLake', source: { type: 'entity', entityName, schemaName } }] }, {});
  });
  if (view.metrics.length) {
    tables.push({ name: FABRIC_METRICS, columns: [],
      measures: view.metrics.map(({ m, dax: code }) => {
        const metricAi = checkAiContext(m.ai_context, `metric '${m.name}'`);
        return tmsl({ name: String(m.name), description: m.description, expression: code,
          ...(metricAi !== undefined ? { annotations: [{ name: NOTE, value: JSON.stringify({ ai_context: metricAi }) }] } : {}) }, {});
      }) });
  }
  const nameOf = n => view.kept.get(lc(n)).name;
  const relationships = view.relationships.map(r => {
    const t = side(r);
    return { name: String(r.name), ...t, fromTable: nameOf(t.fromTable), toTable: nameOf(t.toTable), fromColumn: String(t.fromColumn), toColumn: String(t.toColumn) };
  });
  const modelNotes = view.aiContext !== undefined
    ? { annotations: [{ name: NOTE, value: JSON.stringify({ ai_context: view.aiContext }) }] }
    : {};
  return tmsl({
    name: view.name,
    compatibilityLevel: 1604,
    model: tmsl({ culture: 'en-US', defaultPowerBIDataSourceVersion: 'powerBI_V3', description: view.description, tables,
      ...(relationships.length ? { relationships } : {}), ...modelNotes }, {}),
  }, {});
}

// An engine's type name as TMSL's dataType, or null for one a model cannot hold.
export function tmslType(type) {
  const t = String(type ?? '').trim().toLowerCase();
  if (/\[\]$/.test(t) || /^(struct|list|map|array|union|row|json|geometry|geography|binary|blob|varbinary|bytea|bytes|bit\s+varying|image|interval)\b/.test(t)) return null;
  if (/^(u?(tiny|small|big|huge)?int(eger)?\d*|long|short|byte|int\d+|u(tiny|small|big|huge)?int)\b/.test(t)) return 'int64';
  if (/^(double|float\d*|real)\b/.test(t)) return 'double';
  if (/^(decimal|numeric|number|money|smallmoney|dec)\b/.test(t)) return 'decimal';
  if (/^(bool|boolean|bit)\b/.test(t)) return 'boolean';
  if (/^(date|time|timestamp|datetime\d*|smalldatetime|datetimeoffset|timestamptz)\b/.test(t)) return 'dateTime';
  if (/^(varchar|char|nvarchar|nchar|text|ntext|string|uuid|guid|uniqueidentifier|enum|bpchar|character|clob)\b/.test(t)) return 'string';
  return null;
}

// A dataset with no fields: its source's columns as columnsOf says (fields of that name and type),
// or else its key and relationship columns as text.
function sourceFields(d, doc, columnsOf, onSkip, catalog) {
  const read = columnsOf ? columnsOf(placeOf(d, doc, catalog)) : null;
  if (Array.isArray(read)) {
    return read.flatMap(c => {
      const type = tmslType(c?.type);
      if (!c?.name || !type) {
        onSkip({ kind: 'field', name: c?.name ?? null, dataset: d.name, why: `field '${d.name}.${c?.name}': a column of type ${c?.type}, which a model cannot hold` });
        return [];
      }
      return [{ name: String(c.name), datatype: FROM_TMSL[type], expression: { sql: sqlName(String(c.name)) } }];
    });
  }
  const names = new Set(d.primary_key ?? []);
  for (const r of doc.relationships ?? []) {
    if (r.from === d.name) (r.from_columns ?? []).forEach(c => names.add(c));
    if (r.to === d.name) (r.to_columns ?? []).forEach(c => names.add(c));
  }
  return [...names].map(n => ({ name: n, datatype: 'String', expression: { sql: sqlName(n) } }));
}

// A folder: an object of files by path, each a .yaml or .yml (a document has its datasets,
// version and name as keys instead).
const isFolder = x => x !== null && typeof x === 'object' && !Array.isArray(x) && !('datasets' in x)
  && Object.keys(x).length > 0 && Object.keys(x).every(k => /\.ya?ml$/i.test(k));

// A Fabric semantic view's folder of Apache Ossie files (Context/Semantic Views/<view>/:
// datasets/dimensions.yaml, relationships.yaml, metrics/all.yaml, model.yaml…) as one document,
// merged as Fabric merges them on publish: only the .yaml files (a .yml beside them is not read,
// as Fabric does not read it); each has its version and name; the lists are concatenated in any
// file order (here by path); a dataset, relationship or metric (a metric by its name in any
// case) is defined once across the files; the description is the same wherever it is given. The
// files are parsed already, as a document is (parsing YAML is the caller's). An error is an
// INPUT one, naming the files.
const LISTS = ['datasets', 'relationships', 'metrics', 'custom_extensions', 'nonportable_extensions'];
export function ossieFolder(files) {
  const bad = msg => new DaxError(`Ossie folder: ${msg}`, { code: 'INPUT' });
  const read = Object.entries(files).filter(([p]) => /\.yaml$/i.test(p)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  if (!read.length) throw bad('no .yaml file in it');
  const merged = {}, defined = new Map();
  for (const [path, doc] of read) {
    if (typeof doc === 'string') throw bad(`${path} is text: parse its YAML first (the reader takes parsed documents)`);
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw bad(`${path} is not an Ossie document`);
    for (const key of ['version', 'name']) if (doc[key] == null) throw bad(`${path} has no ${key}`);
    checkVersion(doc.version, `Ossie folder: ${path}`);
    if (doc.description != null) {
      if (merged.description != null && merged.description !== doc.description) throw bad(`${path}'s description differs from another file's (one description for the view)`);
      merged.description = doc.description;
    }
    if (doc.ai_context != null) {
      const ctx = checkAiContext(doc.ai_context, `Ossie folder: ${path}`);
      if (merged.ai_context !== undefined && JSON.stringify(merged.ai_context) !== JSON.stringify(ctx)) {
        throw bad(`${path}'s ai_context differs from another file's (one ai_context for the view)`);
      }
      merged.ai_context = ctx;
    }
    for (const [key, value] of Object.entries(doc)) {
      if (LISTS.includes(key)) {
        if (!Array.isArray(value)) throw bad(`${path}: ${key} is not a list`);
        for (const item of value) {
          if (key.endsWith('extensions') || item?.name == null) continue;
          const id = `${key}:${key === 'metrics' ? String(item.name).toLowerCase() : item.name}`;
          if (defined.has(id)) throw bad(`${key.replace(/s$/, '')} ${item.name} is in ${defined.get(id)} and ${path}`);
          defined.set(id, path);
        }
        merged[key] = [...(merged[key] ?? []), ...value];
      } else if (key !== 'description' && key !== 'ai_context' && !(key in merged)) merged[key] = value;
    }
  }
  merged.datasets ??= [];
  return merged;
}

// The readers of formats/: TMSL (tmsl.js) and Apache Ossie (ossie.js, ossie-sql.js). On the
// contoso model (test/fixtures: calculated tables, calculation groups, a field parameter, roles,
// inactive and many-to-many relationships) and the aac one (conformance/models/aac):
//   - TMSL -> Ossie -> TMSL answers every query as the TMSL does, on DuckDB, over the data;
//   - a measure is SQL where it says the same there, and DAX where not;
//   - the POWER_BI extension holds only what something needs;
//   - conformance/models/aac/ossie.yaml is its model.bim as Ossie;
//   - a file written before (every TMSL property in the extension) reads as it did, and so does
//     a file of the spec before (custom_extensions, their data a JSON string);
//   - a measure made of two tables' measures is the model's, each as AGG(dataset.metric);
//   - AGG, source.column and ROUND read as DAX;
//   - an Ossie file whose metrics and fields are SQL reads as DAX;
//   - an Ossie metric comes back where it was, as the SQL it was written in while unchanged.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';
import { DuckDBInstance } from '@duckdb/node-api';
import { createCompiler, createViews } from '../../src/index.js';
import { tmslToModel, directLakeTables, unplacedTables, storageMode } from '../tmsl.js';
import { tmslToOssie, ossieToTmsl, ossieToModel, ossieSources, tmslType, OSSIE, fabricRefusals } from '../ossie.js';
import { compileWide, wideToSql } from '../ossie-wide.js';
import { metricDax, fieldDax, dialectSourceOf, sourceColumnOf } from '../ossie-sql.js';
import { readModel, formatOf, modelFiles } from '../model.js';
import { stringify } from 'yaml';
import { bim as contoso, setup as contosoData } from '../../test/fixtures/contoso.js';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/^﻿/, '');
const aac = JSON.parse(read('../../conformance/models/aac/model.bim'));
const roundTrip = bim => ossieToTmsl(parse(JSON.stringify(tmslToOssie(bim))));

const CONTOSO = [
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Category[Category], Customer[City], "s", [Sales Amount], "o", [Orders])',
  'EVALUATE ROW("u", CALCULATE([Sales Amount], USERELATIONSHIP(Sales[ShipDate], \'Date\'[Date])), "c", CALCULATE(COUNTROWS(Customer), CROSSFILTER(Sales[CustomerKey], Customer[CustomerKey], BOTH)))',
  'EVALUATE SUMMARIZECOLUMNS(\'Date\'[Year], \'Date\'[Month], "ytd", TOTALYTD([Sales Amount], \'Date\'[Date]))',
  'EVALUATE SUMMARIZECOLUMNS(Customer[City], "t", [Target])',
  'EVALUATE SUMMARIZECOLUMNS(\'Time Calc\'[Time Calc], "s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Scale[Scale], \'Time Calc\'[Time Calc], "s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(\'Big Products\'[Name], "s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Fields[Fields], "s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Product[PriceBand], "v", SUM(Sales[LineValue]))',
];
const everyMeasure = (bim, by) => bim.model.tables.flatMap(t => (t.measures ?? []).flatMap(m =>
  [`EVALUATE ROW("v", [${m.name}])`, ...by.map(q => q(m.name))]));

// What a query answers on DuckDB: its rows in a fixed order, numbers to 9 digits (two ways of
// writing a measure may add up in another order), or its error.
async function answers(bim, setupDb, queries, options = {}) {
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  await setupDb(con);
  const dax = createCompiler(tmslToModel(bim), options);
  const value = v => (typeof v === 'bigint' ? Number(v)
    : v instanceof Date ? v.toISOString()
      : typeof v === 'number' ? Number(v.toPrecision(9))
        : v && typeof v === 'object' && 'toDouble' in v ? Number(v.toDouble().toPrecision(9)) : v);
  const out = [];
  for (const q of queries) {
    try {
      const rows = (await con.runAndReadAll(dax.compile(q).sql)).getRowsJS().map(r => JSON.stringify(r.map(value)));
      out.push({ q, rows: rows.sort() });
    } catch (e) {
      out.push({ q, error: e.code ?? 'ERROR' });
    }
  }
  con.closeSync?.();
  return out;
}

const contosoDb = con => con.run(contosoData);
// The aac model's tables, from conformance/models/aac/data, as the conformance adapter makes them.
async function aacDb(con) {
  const DUCK = { int64: 'BIGINT', double: 'DOUBLE', decimal: 'DECIMAL(18,4)', string: 'VARCHAR', boolean: 'BOOLEAN' };
  const s = x => `'${String(x).replace(/'/g, "''")}'`;
  const dir = new URL('../../conformance/models/aac/data/', import.meta.url);
  const files = new Set(readdirSync(dir));
  for (const t of aac.model.tables) {
    const name = t.partitions[0].source.entityName;
    if (!files.has(`${name}.csv`)) continue;
    const file = new URL(`${name}.csv`, dir);
    const body = readFileSync(file, 'utf8');
    const cols = t.columns.filter(c => !c.type || c.type === 'data');
    const types = cols.map(c => (c.dataType !== 'dateTime' ? DUCK[c.dataType] ?? 'VARCHAR' : /\d{4}-\d\d-\d\d[ T]\d/.test(body) ? 'TIMESTAMP' : 'DATE'));
    const columns = `{${cols.map((c, i) => `${s(c.sourceColumn ?? c.name)}: ${s(types[i])}`).join(', ')}}`;
    const path = decodeURIComponent(file.pathname).replace(/^\/([A-Za-z]:)/, '$1');
    await con.run(`CREATE TABLE "${name}" AS SELECT * FROM read_csv(${s(path)}, header = true, columns = ${columns}, nullstr = '', allow_quoted_nulls = false, quote = '"', escape = '"')`);
  }
}

test('contoso: TMSL -> Ossie -> TMSL answers as the TMSL, every measure, roles included', async () => {
  const queries = [...CONTOSO, ...everyMeasure(contoso, [
    m => `EVALUATE SUMMARIZECOLUMNS(Product[Color], 'Date'[Year], "v", [${m}])`,
    m => `EVALUATE CALCULATETABLE(SUMMARIZECOLUMNS(Customer[City], "v", [${m}]), Category[Category] = "Bikes")`,
  ])];
  const back = roundTrip(contoso);
  for (const roles of [undefined, 'Paris']) {
    const opts = roles ? { roles } : {};
    const [a, b] = await Promise.all([answers(contoso, contosoDb, queries, opts), answers(back, contosoDb, queries, opts)]);
    for (let i = 0; i < queries.length; i++) assert.deepEqual(b[i], a[i], queries[i]);
    assert.ok(a.filter(x => x.rows).length > queries.length / 2, 'most queries answer');
  }
});

test('aac: TMSL -> Ossie -> TMSL answers as the TMSL, every measure', async () => {
  const queries = everyMeasure(aac, [
    m => `EVALUATE SUMMARIZECOLUMNS(dim_region[Region], dim_calendar[month], "v", [${m}])`,
    m => `EVALUATE CALCULATETABLE(SUMMARIZECOLUMNS(dim_region[Region], "v", [${m}]), dim_duid[FuelSourceDescriptor] = "Wind")`,
  ]);
  const [a, b] = await Promise.all([answers(aac, aacDb, queries), answers(roundTrip(aac), aacDb, queries)]);
  for (let i = 0; i < queries.length; i++) assert.deepEqual(b[i], a[i], queries[i]);
  assert.ok(a.filter(x => x.rows).length > queries.length / 2, 'most queries answer');
});

const metricsOf = doc => [...doc.datasets.flatMap(d => (d.metrics ?? []).map(m => ({ ...m, dataset: d.name }))), ...(doc.metrics ?? [])];
const byName = doc => new Map(metricsOf(doc).map(m => [m.name, m]));
const extOf = o => o.nonportable_extensions?.[0].data ?? {};

test('a measure is SQL where it says the same there, DAX where not', () => {
  const m = byName(tmslToOssie(contoso));
  const sql = n => m.get(n).expression.sql;
  assert.equal(sql('Sales Amount'), 'SUM(Amount)');
  assert.equal(m.get('Sales Amount').dataset, 'Sales');
  assert.equal(sql('Orders'), 'NULLIF(COUNT(*), 0)');
  assert.equal(sql('Customers'), 'NULLIF(COUNT(DISTINCT CustomerKey) + MAX(CASE WHEN CustomerKey IS NULL THEN 1 ELSE 0 END), 0)');
  assert.equal(sql('Avg Price'), 'AVG(Price)');
  assert.equal(sql('Line Value Column'), 'SUM(LineValue)');
  // CALCULATE, time intelligence, RELATED, measures of two tables: DAX.
  for (const n of ['All Sales', 'Red Sales', 'Red Sales Kept', 'Sales YTD', 'Line Value', 'Best Customer Sales']) {
    assert.equal(m.get(n).expression.sql, undefined, n);
    assert.equal(m.get(n).expression.nonportable_dialects[0].dialect, 'DAX', n);
  }
  // Named like a column of its table: the model's, its table in the extension.
  assert.equal(m.get('Target').dataset, undefined);
  assert.equal(extOf(m.get('Target')).table, 'CityTarget');
  // A ratio of two tables' measures: the model's, each measure evaluated where it is a metric.
  assert.equal(sql('Return Rate'), 'CAST(AGG(Returns.Returned) AS DOUBLE) / NULLIF(AGG(Sales.Quantity), 0)');
  assert.equal(m.get('Return Rate').dataset, undefined);
  assert.equal(extOf(m.get('Return Rate')).table, 'Sales');

  const a = byName(tmslToOssie(aac));
  assert.equal(a.get('Curtailment rate').expression.sql, 'CAST(100 * SUM(curtailed_mwh) AS DOUBLE) / NULLIF(SUM(available_mwh), 0)');
  // A fixed decimal divided by a number is one in DAX, rounded to four places; SQL's is not.
  assert.equal(a.get('Regional wind curtailed MWh').expression.sql, 'ROUND(SUM(wind_curtailed) / 12, 4)');
  assert.equal(a.get('Price at hour').expression.sql, 'ROUND(SUM(price * intervals) / NULLIF(SUM(intervals), 0), 4)');
  assert.equal(a.get('Registered units').expression.sql, 'NULLIF(COUNT(*), 0)');
  assert.equal(a.get('Average MW at hour').expression.sql, 'ROUND(AGG(fct_summary_hourly."Output MWh hourly") / NULLIF(AGG(dim_month."Month days"), 0), 4)');
  // The field date is DATE in OSSIE_SQL_2026 (a regular name, upper-cased; a quoted one matches
  // as written): a metric reads it as "DATE". Its own expression is the source's column, "date".
  assert.equal(a.get('Days with output').expression.sql, 'NULLIF(COUNT(DISTINCT "DATE") + MAX(CASE WHEN "DATE" IS NULL THEN 1 ELSE 0 END), 0)');
  const fctSummary = tmslToOssie(aac).datasets.find(d => d.name === 'fct_summary');
  assert.equal(fctSummary.fields.find(f => f.name === 'date').expression.sql, '"date"');
  assert.equal(metricDax(a.get('Days with output').expression.sql, fctSummary, tmslToOssie(aac).datasets).dax, "DISTINCTCOUNT('fct_summary'[date])");
  // IF, VAR, a two-argument MAX: DAX.
  for (const n of ['Demand MW', 'Generation MWh', 'Generation MW']) assert.equal(a.get(n).expression.sql, undefined, n);
});

test('the POWER_BI extension holds only what something needs', () => {
  const KEPT = new Set(['isHidden', 'formatString', 'formatStringDefinition', 'displayFolder', 'sortByColumn', 'isAvailableInMdx',
    'isNullable', 'extendedProperties', 'dataType', 'type', 'table', 'dataCategory', 'calculationGroup', 'hierarchies', 'partitions',
    'isActive', 'crossFilteringBehavior', 'fromCardinality', 'toCardinality', 'relyOnReferentialIntegrity',
    'securityFilteringBehavior', 'joinOnDateBehavior', 'model', 'partition']);
  for (const [name, bim] of [['contoso', contoso], ['aac', aac]]) {
    const doc = tmslToOssie(bim);
    const all = [doc, ...doc.datasets, ...doc.datasets.flatMap(d => [...d.fields, ...(d.metrics ?? [])]), ...(doc.relationships ?? []), ...(doc.metrics ?? [])];
    for (const o of all) for (const k of Object.keys(extOf(o))) assert.ok(KEPT.has(k), `${name}: ${o.name}: ${k}`);
    // No measure says its table when it sits on its table's dataset.
    for (const d of doc.datasets) for (const m of d.metrics ?? []) if (extOf(m).table) assert.notEqual(extOf(m).table, d.name);
    // Fields are the source column, in `sql`.
    for (const d of doc.datasets) for (const f of d.fields) assert.ok(f.expression.sql != null || f.expression.nonportable_dialects[0].dialect === 'DAX', f.name);
  }
});

// A Direct Lake model of two tables, as Fabric gives one: lineage tags, annotations, a role's members.
const URL_ = 'Sql.Database("x", "y") // https://onelake.dfs.fabric.microsoft.com/00000000-0000-0000-0000-000000000001/00000000-0000-0000-0000-000000000002';
const directLake = () => {
  const table = name => ({
    name, lineageTag: 'x', annotations: [{ name: 'a', value: 'b' }],
    columns: [{ name: 'id', dataType: 'int64', sourceColumn: 'id', lineageTag: 'y', summarizeBy: 'none', isKey: true }],
    partitions: [{ name, mode: 'directLake', source: { type: 'entity', entityName: name, schemaName: 'dbo', expressionSource: 'DatabaseQuery' } }],
  });
  return { name: 'dl', compatibilityLevel: 1604, model: {
    culture: 'en-US', defaultMode: 'directLake', annotations: [{ name: 'PBI', value: '1' }],
    tables: [table('a'), table('b')],
    expressions: [{ name: 'DatabaseQuery', kind: 'm', expression: URL_, lineageTag: 'z' }, { name: 'Unused', kind: 'm', expression: '1' }],
    roles: [{ name: 'r', modelPermission: 'read', members: [{ memberName: 'someone@example.com' }], tablePermissions: [{ name: 'a', filterExpression: 'a[id] = 1' }] }],
  } };
};

test('a Direct Lake model: one partition and its expression for the model, nothing per table', () => {
  const url = URL_;
  const doc = tmslToOssie(directLake());
  for (const d of doc.datasets) assert.equal(d.nonportable_extensions, undefined, d.name);
  for (const d of doc.datasets) for (const f of d.fields) assert.equal(f.nonportable_extensions, undefined, f.name);
  assert.deepEqual(extOf(doc), {
    model: { defaultMode: 'directLake', expressions: [{ name: 'DatabaseQuery', kind: 'm', expression: url }],
      roles: [{ name: 'r', tablePermissions: [{ name: 'a', filterExpression: 'a[id] = 1' }] }] },
    partition: { mode: 'directLake', expressionSource: 'DatabaseQuery' },
  });
  const back = ossieToTmsl(doc);
  assert.deepEqual(back.model.tables[0].partitions, [{ name: 'a', mode: 'directLake', source: { type: 'entity', entityName: 'a', schemaName: 'dbo', expressionSource: 'DatabaseQuery' } }]);
  assert.deepEqual(back.model.expressions, [{ name: 'DatabaseQuery', kind: 'm', expression: url }]);
  assert.deepEqual(back.model.tables[1].columns, [{ name: 'id', dataType: 'int64', sourceColumn: 'id', isKey: true, summarizeBy: 'none' }]);
});

test("hidden, display folders and summarizeBy: Ossie's extended_metadata, not the extension", () => {
  const bim = { name: 'x', model: { tables: [{ name: 't',
    columns: [{ name: 'a', dataType: 'int64', sourceColumn: 'a', isHidden: true, displayFolder: 'A;B\\C', summarizeBy: 'distinctCount' },
      { name: 'b', dataType: 'string', sourceColumn: 'b', summarizeBy: 'default' }],
    measures: [{ name: 'm', expression: 'SUM(t[a])', isHidden: true, displayFolder: 'K' }],
    partitions: [{ name: 't', source: { type: 'entity', entityName: 't', schemaName: 'dbo' } }] }] } };
  const doc = tmslToOssie(bim);
  const [a, b] = doc.datasets[0].fields;
  assert.deepEqual(a.extended_metadata, { hidden: true, group_labels: ['A', 'B\\C'], default_aggregation: 'count_distinct' });
  assert.equal(a.nonportable_extensions, undefined);
  assert.equal(b.extended_metadata, undefined);
  const m = doc.datasets[0].metrics[0];
  assert.deepEqual(m.extended_metadata, { hidden: true, group_labels: ['K'] });
  assert.equal(extOf(m).isHidden, undefined);
  assert.equal(extOf(m).displayFolder, undefined);
  const t = ossieToTmsl(doc).model.tables[0];
  assert.deepEqual(pickOf(t.columns[0], ['isHidden', 'displayFolder', 'summarizeBy']), { isHidden: true, displayFolder: 'A;B\\C', summarizeBy: 'distinctCount' });
  assert.equal(t.columns[1].summarizeBy, undefined);
  assert.deepEqual(pickOf(t.measures[0], ['isHidden', 'displayFolder', 'summarizeBy']), { isHidden: true, displayFolder: 'K' });
  // Written before, in the extension: read as it was, and the extension wins.
  const before = structuredClone(doc);
  const f = before.datasets[0].fields[0];
  delete f.extended_metadata;
  f.nonportable_extensions = [{ vendor_name: 'POWER_BI', data: { isHidden: true, displayFolder: 'Old' } }];
  assert.deepEqual(pickOf(ossieToTmsl(before).model.tables[0].columns[0], ['isHidden', 'displayFolder']), { isHidden: true, displayFolder: 'Old' });
});
const pickOf = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

test('a table named in full: the name is its source, with no partition or expression kept', () => {
  const name = t => `lakehouse."my ws".nem.dbo.${t.name}`;
  const doc = tmslToOssie(directLake(), 'dl', { source: name });
  assert.deepEqual(doc.datasets.map(d => d.source), ['lakehouse."my ws".nem.dbo.a', 'lakehouse."my ws".nem.dbo.b']);
  for (const d of doc.datasets) assert.equal(d.nonportable_extensions, undefined, d.name);
  // Left: the role alone. No expression, no partition, no storage mode.
  assert.deepEqual(extOf(doc), { model: { roles: [{ name: 'r', tablePermissions: [{ name: 'a', filterExpression: 'a[id] = 1' }] }] } });
  const back = ossieToTmsl(doc);
  assert.deepEqual(back.model.tables[0].partitions, [{ name: 'a', source: { type: 'entity', entityName: 'a', schemaName: 'lakehouse."my ws".nem.dbo' } }]);
  assert.equal(back.model.expressions, undefined);
  // One named, one not: the other keeps the model's partition, the named one does not take it.
  const mixed = tmslToOssie(directLake(), 'dl', { source: t => (t.name === 'a' ? name(t) : null) });
  assert.deepEqual(extOf(mixed).partition, { mode: 'directLake', expressionSource: 'DatabaseQuery' });
  const [a, b] = ossieToTmsl(mixed).model.tables.map(t => t.partitions[0]);
  assert.deepEqual(a, { name: 'a', source: { type: 'entity', entityName: 'a', schemaName: 'lakehouse."my ws".nem.dbo' } });
  assert.deepEqual(b, { name: 'b', mode: 'directLake', source: { type: 'entity', entityName: 'b', schemaName: 'dbo', expressionSource: 'DatabaseQuery' } });
});

test('aac: ossie.yaml is its model.bim as Ossie', () => {
  assert.deepEqual(parse(read('../../conformance/models/aac/ossie.yaml')), tmslToOssie(aac, 'aac'));
});

test('a file written before, every TMSL property in the extension, reads as it did', () => {
  // conformance/tools/aac/ossie.yaml is such a file, the source of models/aac/model.bim.
  const opts = { tableSource: t => `v_${t.name}` };
  const [a, b] = [tmslToModel(aac), ossieToModel(parse(read('../../conformance/tools/aac/ossie.yaml')))].map(m => createCompiler(m, opts));
  const measures = aac.model.tables.flatMap(t => (t.measures ?? []).map(m => m.name));
  assert.ok(measures.length > 40);
  for (const m of measures) for (const q of [`EVALUATE ROW("v", [${m}])`,
    `EVALUATE SUMMARIZECOLUMNS(dim_region[Region], dim_calendar[month], "v", [${m}])`]) {
    assert.equal(b.compile(q).sql, a.compile(q).sql, q);
  }
});

test('a file of the spec before, custom_extensions with their data a JSON string, reads the same', () => {
  const before = v => (Array.isArray(v) ? v.map(before)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => (k === 'nonportable_extensions'
      ? ['custom_extensions', x.map(e => ({ vendor_name: e.vendor_name, data: JSON.stringify(e.data) }))] : [k, before(x)])))
    : v);
  for (const bim of [contoso, aac]) {
    const doc = tmslToOssie(bim);
    const old = { ...before(doc), version: '0.2.0.dev0' };
    assert.ok(/"custom_extensions"/.test(JSON.stringify(old)) && !/"nonportable_extensions"/.test(JSON.stringify(old)));
    assert.deepEqual(ossieToTmsl(old), ossieToTmsl(doc));
    // Written again, it is the spec's of now.
    assert.deepEqual(tmslToOssie(ossieToTmsl(old), doc.name), doc);
  }
});

// Files as each version writes them, by hand (not tmslToOssie's output made older): read as the
// model they say, and a query compiles on it.
const shop = (yaml) => {
  const bim = ossieToTmsl(parse(yaml));
  const table = n => bim.model.tables.find(t => t.name === n);
  const column = (t, n) => table(t).columns.find(c => c.name === n);
  const measure = n => bim.model.tables.flatMap(t => (t.measures ?? []).map(m => ({ ...m, on: t.name }))).find(m => m.name === n);
  const sql = createCompiler(tmslToModel(bim)).compile('EVALUATE SUMMARIZECOLUMNS(customers[name], "t", [Total])').sql;
  assert.match(sql, /select/i);
  return { bim, table, column, measure };
};

test('Ossie 0.2.0.dev0: expressions under dialects (ANSI_SQL, DAX), no extension', () => {
  const { bim, column, measure } = shop(`
version: 0.2.0.dev0
name: shop
datasets:
  - name: sales
    source: dbo.sales
    primary_key: [id]
    fields:
      - name: id
        expression: { dialects: [{ dialect: ANSI_SQL, expression: id }] }
      - name: amount
        expression: { dialects: [{ dialect: ANSI_SQL, expression: amount }] }
      - name: cust_id
        expression: { dialects: [{ dialect: ANSI_SQL, expression: customer_id }] }
      - name: big
        expression: { dialects: [{ dialect: DAX, expression: "IF(sales[amount] > 100, 1, 0)" }] }
    metrics:
      - name: Total
        expression: { dialects: [{ dialect: DAX, expression: "SUM(sales[amount])" }] }
  - name: customers
    source: dbo.customers
    primary_key: [id]
    fields:
      - name: id
        expression: { dialects: [{ dialect: ANSI_SQL, expression: id }] }
      - name: name
        expression: { dialects: [{ dialect: ANSI_SQL, expression: name }] }
relationships:
  - name: sales_customers
    from: sales
    to: customers
    from_columns: [cust_id]
    to_columns: [id]
`);
  assert.equal(column('sales', 'cust_id').sourceColumn, 'customer_id');
  assert.equal(column('sales', 'id').isKey, true);
  assert.deepEqual(pickOf(column('sales', 'big'), ['type', 'expression']), { type: 'calculated', expression: 'IF(sales[amount] > 100, 1, 0)' });
  assert.deepEqual(pickOf(measure('Total'), ['on', 'expression']), { on: 'sales', expression: 'SUM(sales[amount])' });
  assert.deepEqual(pickOf(bim.model.relationships[0], ['fromTable', 'fromColumn', 'toTable', 'toColumn']),
    { fromTable: 'sales', fromColumn: 'cust_id', toTable: 'customers', toColumn: 'id' });
});

test('Ossie 0.2.0.dev0 with the POWER_BI extension (custom_extensions, data a JSON string): every property read', () => {
  const pbi = data => `[{ vendor_name: POWER_BI, data: ${JSON.stringify(JSON.stringify(data))} }]`;
  const { bim, table, column, measure } = shop(`
version: 0.2.0.dev0
name: shop
datasets:
  - name: sales
    source: dbo.sales
    fields:
      - name: amount
        expression: { dialects: [{ dialect: ANSI_SQL, expression: amount }] }
        custom_extensions: ${pbi({ isHidden: true, displayFolder: 'Money;Raw', formatString: '#,0.00', summarizeBy: 'sum' })}
      - name: cust_id
        expression: { dialects: [{ dialect: ANSI_SQL, expression: cust_id }] }
    metrics:
      - name: Total
        expression: { dialects: [{ dialect: DAX, expression: "SUM(sales[amount])" }] }
        custom_extensions: ${pbi({ table: 'customers', isHidden: true, displayFolder: 'KPI', formatString: '0.0' })}
    custom_extensions: ${pbi({ isHidden: true })}
  - name: customers
    source: dbo.customers
    fields:
      - name: id
        expression: { dialects: [{ dialect: ANSI_SQL, expression: id }] }
      - name: name
        expression: { dialects: [{ dialect: ANSI_SQL, expression: name }] }
relationships:
  - name: sales_customers
    from: sales
    to: customers
    from_columns: [cust_id]
    to_columns: [id]
    custom_extensions: ${pbi({ crossFilteringBehavior: 'bothDirections' })}
custom_extensions: ${pbi({ model: { defaultMode: 'directLake', expressions: [{ name: 'DatabaseQuery', kind: 'm', expression: 'x' }] }, partition: { mode: 'directLake', expressionSource: 'DatabaseQuery' } })}
`);
  assert.equal(table('sales').isHidden, true);
  assert.deepEqual(pickOf(column('sales', 'amount'), ['isHidden', 'displayFolder', 'formatString', 'summarizeBy']),
    { isHidden: true, displayFolder: 'Money;Raw', formatString: '#,0.00', summarizeBy: 'sum' });
  assert.deepEqual(pickOf(measure('Total'), ['on', 'isHidden', 'displayFolder', 'formatString']), { on: 'customers', isHidden: true, displayFolder: 'KPI', formatString: '0.0' });
  assert.equal(bim.model.relationships[0].crossFilteringBehavior, 'bothDirections');
  assert.equal(bim.model.defaultMode, 'directLake');
  assert.deepEqual(table('customers').partitions[0], { name: 'customers', mode: 'directLake', source: { type: 'entity', entityName: 'customers', schemaName: 'dbo', expressionSource: 'DatabaseQuery' } });
});

test("Ossie 0.3.0.dev0 as apache/ossie main writes it: sql, nonportable_dialects, display_name, extended_metadata, nonportable_extensions", () => {
  const { bim, column, measure } = shop(`
version: 0.3.0.dev0
name: shop
datasets:
  - name: sales
    source: dbo.sales
    primary_key: [id]
    fields:
      - name: id
        expression: { sql: id }
        datatype: Integer
      - name: amount
        display_name: Amount (AUD)
        expression: { sql: amount }
        datatype: Decimal
        ai_context: { synonyms: [revenue] }
        extended_metadata: { hidden: true, group_labels: [Money, Raw], default_aggregation: sum }
        nonportable_extensions: [{ vendor_name: POWER_BI, data: { formatString: "#,0.00" } }]
      - name: day
        expression: { sql: order_date }
        datatype: Date
        extended_metadata: { default_time_granularity: month, default_aggregation: median }
      - name: cust_id
        expression: { sql: cust_id }
      - name: big
        expression: { nonportable_dialects: [{ dialect: DAX, expression: "IF(sales[amount] > 100, 1, 0)" }] }
    metrics:
      - name: Total
        display_name: Total sales
        expression: { sql: SUM(amount) }
        extended_metadata: { hidden: true, group_labels: [KPI], desired_direction: higher_is_better }
      - name: Orders
        expression: { nonportable_dialects: [{ dialect: DAX, expression: "COUNTROWS(sales)" }] }
  - name: customers
    source: dbo.customers
    primary_key: [id]
    fields:
      - name: id
        expression: { sql: id }
      - name: name
        expression: { sql: name }
relationships:
  - name: sales_customers
    from: sales
    to: customers
    from_columns: [cust_id]
    to_columns: [id]
`);
  assert.deepEqual(pickOf(column('sales', 'amount'), ['sourceColumn', 'dataType', 'isHidden', 'displayFolder', 'formatString', 'summarizeBy']),
    { sourceColumn: 'amount', dataType: 'decimal', isHidden: true, displayFolder: 'Money;Raw', formatString: '#,0.00', summarizeBy: 'sum' });
  // What Power BI has no value for (median, a time granularity, a display name, a direction) is not made up.
  assert.deepEqual(pickOf(column('sales', 'day'), ['sourceColumn', 'summarizeBy']), { sourceColumn: 'order_date' });
  assert.deepEqual(pickOf(measure('Total'), ['on', 'expression', 'isHidden', 'displayFolder']), { on: 'sales', expression: "SUM('sales'[amount])", isHidden: true, displayFolder: 'KPI' });
  assert.equal(measure('Orders').expression, 'COUNTROWS(sales)');
  assert.equal(column('sales', 'big').type, 'calculated');
  assert.doesNotMatch(JSON.stringify(bim), /display_name|Total sales|desired_direction|default_time_granularity|median/);
});

test('a metric with its SQL and its DAX side by side: the DAX is read, and both are written back', () => {
  const doc = {
    version: '0.3.0.dev0',
    name: 'shop',
    datasets: [
      { name: 'orders', source: 'sales.orders', fields: [{ name: 'amount', expression: { sql: 'amt' }, datatype: 'Decimal' }], metrics: [
        { name: 'total', expression: { sql: 'SUM(amt)', nonportable_dialects: [{ dialect: 'DAX', expression: "SUM('orders'[amount]) + 0" }] } },
      ] },
      { name: 'returns', source: 'sales.returns', fields: [{ name: 'qty', expression: { sql: 'qty' }, datatype: 'Integer' }], metrics: [
        { name: 'returned', expression: { sql: 'SUM(qty)' } },
      ] },
    ],
    metrics: [
      { name: 'return rate', expression: { sql: 'AGG(returns.returned) / AGG(orders.total)', nonportable_dialects: [{ dialect: 'DAX', expression: 'DIVIDE([returned], [total]) + 0' }] } },
    ],
  };
  const bim = ossieToTmsl(doc);
  const dax = Object.fromEntries(bim.model.tables.flatMap(t => (t.measures ?? []).map(m => [m.name, m.expression])));
  assert.deepEqual(dax, { total: "SUM('orders'[amount]) + 0", returned: "SUM('returns'[qty])", 'return rate': 'DIVIDE([returned], [total]) + 0' });
  const back = tmslToOssie(bim, 'shop');
  assert.deepEqual(back.datasets[0].metrics.map(m => [m.name, m.expression]), doc.datasets[0].metrics.map(m => [m.name, m.expression]));
  assert.deepEqual(back.metrics.map(m => [m.name, m.expression]), doc.metrics.map(m => [m.name, m.expression]));
  // The DAX changed in the model: the SQL kept beside it no longer says the same, so the SQL is the new DAX's.
  bim.model.tables.find(t => t.name === 'orders').measures.find(m => m.name === 'total').expression = "SUM('orders'[amount])";
  assert.deepEqual(tmslToOssie(bim, 'shop').datasets[0].metrics.find(m => m.name === 'total').expression,
    { sql: 'SUM(amount)' });
});

test('AGG(dataset.metric), source.column and ROUND read as DAX', () => {
  const doc = {
    version: '0.3.0.dev0',
    name: 'shop',
    datasets: [
      { name: 'orders', source: 'sales.orders', fields: [{ name: 'amount', expression: { sql: 'amt' }, datatype: 'Decimal' }], metrics: [
        { name: 'total', expression: { sql: 'SUM(source.amt)' } },
        { name: 'order count', expression: { sql: 'COUNT(*)' } },
      ] },
      { name: 'returns', source: 'sales.returns', fields: [{ name: 'qty', expression: { sql: 'qty' }, datatype: 'Integer' }], metrics: [
        { name: 'returned', expression: { sql: 'SUM(qty)' } },
      ] },
    ],
    metrics: [
      { name: 'average', expression: { sql: 'ROUND(AGG(orders.total) / AGG(orders."order count"), 2)' } },
      { name: 'return rate', expression: { sql: 'AGG(returns.returned) / NULLIF(AGG(orders."order count"), 0)' } },
    ],
  };
  const bim = ossieToTmsl(doc);
  const dax = Object.fromEntries(bim.model.tables.flatMap(t => (t.measures ?? []).map(m => [m.name, [t.name, m.expression]])));
  assert.deepEqual(dax, {
    total: ['orders', "SUM('orders'[amount])"],
    'order count': ['orders', "COUNTROWS('orders')"],
    returned: ['returns', "SUM('returns'[qty])"],
    average: ['orders', 'ROUND(DIVIDE([total], [order count]), 2)'],
    'return rate': ['returns', 'DIVIDE([returned], [order count])'],
  });
  // Back: each where it was, as it was written.
  const back = tmslToOssie(bim, 'shop');
  assert.deepEqual(back.metrics.map(m => [m.name, m.expression]), doc.metrics.map(m => [m.name, m.expression]));
  assert.deepEqual(back.datasets[0].metrics.map(m => [m.name, m.expression]), doc.datasets[0].metrics.map(m => [m.name, m.expression]));
  assert.ok(createCompiler(tmslToModel(bim)).compile('EVALUATE ROW("a", [average], "r", [return rate])').sql);
  // AGG is the model's alone, takes one dataset.metric and no FILTER; source.column is a column of the source, declared or not.
  // Each is left out, the model read without it, and onSkip says why.
  const refused = (where, sql) => {
    const d = JSON.parse(JSON.stringify(doc));
    (where === 'model' ? d.metrics : d.datasets[0].metrics).push({ name: 'x', expression: { sql } });
    const skipped = [];
    const out = ossieToTmsl(d, { onSkip: s => skipped.push(s) });
    const names = out.model.tables.flatMap(t => (t.measures ?? []).map(m => m.name));
    assert.ok(!names.includes('x') && names.includes('average'), sql);
    assert.equal(skipped.length, 1, sql);
    assert.equal(skipped[0].kind, 'metric');
    assert.equal(skipped[0].name, 'x');
    assert.match(skipped[0].why, /metric 'x' has no DAX expression, and its SQL is beyond what dax-sql reads/, sql);
  };
  refused('dataset', 'AGG(orders.total)');
  refused('model', 'AGG(orders.amount)');
  refused('model', 'AGG(orders.total) FILTER (WHERE orders.amount > 1)');
  refused('model', 'SUM(orders.missing)');
});

// dax-sql-duckdb#27: Ossie's Name Resolution.
test('a field\'s names, and source.column, are the source\'s columns, whether a field declares them or not', async () => {
  const f = (name, sql, datatype) => ({ name, expression: { sql }, datatype });
  const doc = { version: '0.3.0.dev0', name: 'm', datasets: [{ name: 't', source: 'src', primary_key: ['id'], fields: [
    f('id', 'id', 'Integer'), f('v', 'v * 100', 'Integer'), f('w', 'v + 1', 'Integer'), f('initial', 'SUBSTRING(s, 1, 1)', 'String'),
    f('next_day', "DATEADD('day', 1, d)", 'Date'), f('month', 'DATE_TRUNC(month, d)', 'Date'), f('of_field', 'w + 1', 'Integer'), f('bad', 'NO_SUCH(v)', 'Integer'),
  ], metrics: [
    { name: 'of_source', expression: { sql: 'SUM(source.v)' }, datatype: 'Integer' },
    { name: 'of_field_v', expression: { sql: 'SUM(v)' }, datatype: 'Integer' },
    { name: 'flagged', expression: { sql: 'SUM(source.dc) FILTER (WHERE source.b)' }, datatype: 'Decimal' },
  ] }] };
  const skipped = [];
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s.name) });
  assert.deepEqual(skipped, ['bad']);
  // Back: the fields that were declared, as they were written.
  assert.deepEqual(tmslToOssie(bim).datasets[0].fields.map(x => [x.name, x.expression.sql]), doc.datasets[0].fields.filter(x => x.name !== 'bad').map(x => [x.name, x.expression.sql]));
  const dax = createCompiler(tmslToModel(bim));
  assert.deepEqual(dax.describe().tables[0].columns.map(c => c.name), ['id', 'v', 'w', 'initial', 'next_day', 'month', 'of_field']);
  assert.deepEqual(dax.compile('EVALUATE t').columns.length, 7);
  assert.throws(() => dax.compile('SELECT "source.v" FROM t'), /no column/);
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  await con.run("CREATE TABLE src AS SELECT * FROM (VALUES (1, 10, 'ab', DATE '2024-02-29', 1.50::DECIMAL(9,2), true), (2, 20, 'cd', DATE '2023-12-31', 2.25::DECIMAL(9,2), false)) t(id, v, s, d, dc, b)");
  const rows = async q => (await con.runAndReadAll(dax.compile(q).sql)).getRowsJson().map(r => r.map(v => String(v).replace(/ 00:00:00$/, '')));
  assert.deepEqual(await rows('SELECT id, v, w, initial, next_day, month FROM t ORDER BY id'),
    [['1', '1000', '11', 'a', '2024-03-01', '2024-02-01'], ['2', '2000', '21', 'c', '2024-01-01', '2023-12-01']]);
  assert.deepEqual((await rows('SELECT AGG(of_source), AGG(of_field_v), AGG(flagged) FROM t')).map(r => r.map(Number)), [[30, 3000, 1.5]]);
  await assert.rejects(rows('SELECT id, of_field FROM t'), /"?w"?/);
  con.closeSync();
});

test('Ossie relationships join on the values of named fields, including expressions', async () => {
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  const field = (name, sql) => ({ name, datatype: 'Integer', expression: { sql } });
  try {
    await con.run('CREATE TABLE orders AS SELECT * FROM (VALUES (1, 1), (2, 2), (3, 9), (4, NULL)) t(seq, fk)');
    await con.run('CREATE TABLE customers AS SELECT * FROM (VALUES (1, 10), (2, 20), (3, 30)) t(pk, score)');
    for (const [from, to] of [['fk', 'pk'], ['fk + 1', 'pk'], ['fk', 'pk + 1'], ['fk + 2', 'pk + 1']]) {
      const doc = { version: '0.3.0.dev0', name: 'm', datasets: [
        { name: 'orders', source: 'orders', fields: [field('seq', 'seq'), field('buyer', from)] },
        { name: 'customers', source: 'customers', primary_key: ['id'], fields: [field('id', to), field('score', 'score')] },
      ], relationships: [{ name: 'buyer', from: 'orders', to: 'customers', from_columns: ['buyer'], to_columns: ['id'] }] };
      const model = tmslToModel(ossieToTmsl(doc));
      const dax = createCompiler(model);
      const rows = async sql => (await con.runAndReadAll(sql)).getRowsJS().map(r => r.map(v => v == null ? null : Number(v)));
      const query = 'EVALUATE SELECTCOLUMNS(orders, "n", orders[seq], "v", RELATED(customers[score])) ORDER BY [n]';
      assert.deepEqual(await rows(dax.compile(query).sql),
        await rows(`SELECT seq, score FROM orders LEFT JOIN customers ON ${from} = ${to} ORDER BY seq`), `${from} = ${to}`);
      const grouped = 'EVALUATE SUMMARIZECOLUMNS(customers[score], "n", COUNTROWS(orders)) ORDER BY customers[score]';
      assert.deepEqual(await rows(dax.compile(grouped).sql),
        await rows(`SELECT score, COUNT(*) FROM orders LEFT JOIN customers ON ${from} = ${to} GROUP BY score ORDER BY score NULLS FIRST`), `${from} = ${to}`);
      for (const dialect of ['tsql', 'polars', 'sparksql']) {
        const compiler = createCompiler(model, { dialect });
        compiler.compile(query);
        compiler.compile(grouped);
      }
    }
  } finally { con.closeSync(); }
});

// dax-sql-duckdb#28: any DAX, in the model or the query, and text is Power BI's.
test('a SQL query of a model with no DAX compares text as DuckDB; with any DAX, as Power BI', async () => {
  const doc = { version: '0.3.0.dev0', name: 'm', datasets: [{ name: 't', source: 'src', primary_key: ['city'], fields: [
    { name: 'city', expression: { sql: 'city' }, datatype: 'String' }, { name: 'v', expression: { sql: 'v' }, datatype: 'Integer' },
  ], metrics: [
    { name: 'total', expression: { sql: 'SUM(v)' }, datatype: 'Integer' },
    { name: 'paris', expression: { sql: "SUM(v) FILTER (WHERE city = 'paris')" }, datatype: 'Integer' },
    { name: 'least', expression: { sql: 'MIN(city)' }, datatype: 'String' },
  ] }] };
  const withDax = JSON.parse(JSON.stringify(doc));
  withDax.datasets[0].metrics.push({ name: 'd', expression: { nonportable_dialects: [{ dialect: 'DAX', expression: 'SUM(t[v])' }] } });
  const bims = [ossieToTmsl(doc), ossieToTmsl(withDax)];
  // A measure Power BI added since is DAX too.
  const edited = JSON.parse(JSON.stringify(bims[0]));
  edited.model.tables[0].measures.push({ name: 'added', expression: 'SUM(t[v])' });
  const [sql, dax, later] = [...bims, edited].map(b => createCompiler(tmslToModel(b)));
  assert.deepEqual([sql, dax, later].map(c => c.model.sqlOnly), [true, false, false]);
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  await con.run("INSTALL icu; LOAD icu; CREATE TABLE src AS SELECT * FROM (VALUES ('Paris', 10), ('paris', 20), ('Lyon', 30), ('LYON', 40)) t(city, v)");
  const rows = async (c, q) => (await con.runAndReadAll(c.compile(q).sql)).getRowsJson().map(r => r.map(x => (x == null ? null : String(x)))).sort();
  const cases = [
    ["SELECT AGG(total), AGG(paris), AGG(least) FROM t", [['100', '20', 'LYON']], null],
    ["SELECT AGG(total) FROM t WHERE city = 'PARIS'", [[null]], [['30']]],
    ["SELECT AGG(total) FROM t WHERE city LIKE '%ON%'", [['40']], [['70']]],
    ["SELECT AGG(total) FROM t WHERE 'a' = 'A'", [[null]], [['100']]],
    ['SELECT LOWER(city) AS c, AGG(total) AS n FROM t GROUP BY LOWER(city)', [['lyon', '70'], ['paris', '30']], [['lyon', '70'], ['paris', '30']]],
  ];
  for (const [q, binary, powerBi] of cases) {
    assert.deepEqual(await rows(sql, q), binary, q);
    if (powerBi) assert.deepEqual(await rows(dax, q), powerBi, q);
  }
  // Spellings of one text are one group in Power BI, each row counted once.
  assert.deepEqual((await rows(dax, 'SELECT SUBSTRING(city, 1, 1) AS c, AGG(total) AS n FROM t GROUP BY SUBSTRING(city, 1, 1)')).map(r => r[1]).sort(), ['30', '70']);
  assert.deepEqual(await rows(sql, 'EVALUATE ROW("v", CALCULATE([total], t[city] = "PARIS"))'), [['30']]);
  con.closeSync();
});

test('an Ossie file whose metrics and fields are SQL reads as DAX', () => {
  const doc = {
    version: '0.3.0.dev0',
    name: 'shop',
    datasets: [
      { name: 'orders', source: 'sales.orders', primary_key: ['order_id'], fields: [
        { name: 'order_id', expression: { sql: 'o_id' }, datatype: 'Integer' },
        { name: 'customer_id', expression: { sql: 'customer_id' }, datatype: 'Integer' },
        { name: 'amount', expression: { sql: '"Amount"' }, datatype: 'Decimal' },
        { name: 'qty', expression: { sql: 'qty' }, datatype: 'Integer' },
        { name: 'double_amount', expression: { sql: '"Amount" * 2' }, datatype: 'Decimal' },
      ], metrics: [
        { name: 'order_count', expression: { sql: 'COUNT(*)' } },
        { name: 'avg_order', expression: { sql: 'SUM(amount) / COUNT(DISTINCT order_id)' } },
        { name: 'per_item', expression: { sql: 'SUM(amount * qty)' } },
      ] },
      { name: 'customers', source: 'sales.customers', primary_key: ['id'], fields: [{ name: 'id', expression: { sql: 'id' } }] },
    ],
    relationships: [{ name: 'orders_customers', from: 'orders', to: 'customers', from_columns: ['customer_id'], to_columns: ['id'] }],
    metrics: [{ name: 'revenue', expression: { sql: 'SUM(orders.amount)' } }],
  };
  const bim = ossieToTmsl(doc);
  const [orders] = bim.model.tables;
  const dax = Object.fromEntries(orders.measures.map(m => [m.name, m.expression]));
  assert.deepEqual(dax, {
    order_count: "COUNTROWS('orders')",
    avg_order: "DIVIDE(CONVERT(SUM('orders'[amount]), DOUBLE), DISTINCTCOUNTNOBLANK('orders'[order_id]))",
    per_item: "SUMX('orders', 'orders'[amount] * 'orders'[qty])",
    revenue: "SUM('orders'[amount])",
  });
  const col = n => orders.columns.find(c => c.name === n);
  assert.equal(col('amount').sourceColumn, 'Amount');
  assert.equal(col('order_id').sourceColumn, 'o_id');
  assert.deepEqual([col('double_amount').type, col('double_amount').expression], ['calculated', "'orders'[amount] * 2"]);
  assert.ok(createCompiler(tmslToModel(bim)).compile('EVALUATE SUMMARIZECOLUMNS(customers[id], "r", [revenue], "a", [avg_order])').sql);
});

test("an Ossie metric comes back where it was, as its SQL while its DAX is what that SQL read as", () => {
  const doc = {
    version: '0.3.0.dev0',
    name: 'm0',
    datasets: [{ name: 'sales', source: 'samples.sales.orders', fields: [
      { name: 'amount', expression: { sql: 'amount' }, datatype: 'Decimal' },
      { name: 'status', expression: { sql: 'status' }, datatype: 'String' },
      { name: 'qty', expression: { nonportable_dialects: [{ dialect: 'ANSI_SQL', expression: 'qty' }] }, datatype: 'Integer' },
      { name: 'with_tax', expression: { nonportable_dialects: [{ dialect: 'ANSI_SQL', expression: 'amount * 1.1' }] }, datatype: 'Decimal' },
    ], metrics: [
      { name: 'orders', expression: { sql: 'COUNT(sales.amount)' }, datatype: 'Integer' },
      { name: 'items', expression: { nonportable_dialects: [{ dialect: 'ANSI_SQL', expression: 'SUM(qty)' }] } },
    ] }],
    metrics: [
      { name: 'total_amount', expression: { sql: 'SUM(amount)' }, datatype: 'Decimal' },
      { name: 'completed', expression: { sql: "SUM(CASE WHEN sales.status = 'completed' THEN sales.amount ELSE 0 END)" } },
    ],
  };
  const bim = ossieToTmsl(doc);
  const measure = n => bim.model.tables[0].measures.find(m => m.name === n);
  // A bare name in a model's own metric: the field one dataset has.
  assert.equal(measure('total_amount').expression, "SUM('sales'[amount])");
  // An ANSI_SQL expression is a calculated column, not a source column of that name.
  const withTax = bim.model.tables[0].columns.find(c => c.name === 'with_tax');
  assert.deepEqual([withTax.type, withTax.expression, withTax.sourceColumn], ['calculated', "'sales'[amount] * 1.1", undefined]);
  let back = tmslToOssie(bim, 'm0');
  assert.deepEqual(back.metrics.map(m => [m.name, m.expression.sql, m.datatype]), [
    ['total_amount', 'SUM(amount)', 'Decimal'],
    ['completed', "SUM(CASE WHEN sales.status = 'completed' THEN sales.amount ELSE 0 END)", undefined],
  ]);
  // Every expression as it was written, in its dialect.
  assert.deepEqual(back.datasets[0].metrics.map(m => [m.name, m.expression, m.datatype]),
    doc.datasets[0].metrics.map(m => [m.name, m.expression, m.datatype]));
  assert.deepEqual(back.datasets[0].fields.map(f => [f.name, f.expression]), doc.datasets[0].fields.map(f => [f.name, f.expression]));
  // Changed in Power BI: translated, no longer what it was read from.
  measure('total_amount').expression = "SUM('sales'[amount]) * 2";
  bim.model.tables[0].columns.find(c => c.name === 'with_tax').expression = "'sales'[amount] * 2";
  back = tmslToOssie(bim, 'm0');
  assert.notEqual(back.metrics[0].expression.sql, 'SUM(amount)');
  assert.notDeepEqual(back.datasets[0].fields.find(f => f.name === 'with_tax').expression, doc.datasets[0].fields[3].expression);
  assert.deepEqual(back.metrics.map(m => m.name), ['total_amount', 'completed']);
});

test('a metric with neither DAX nor SQL dax-sql reads is left out, saying why', () => {
  const doc = tmslToOssie(contoso);
  doc.metrics = [{ name: 'x', expression: { sql: 'UNKNOWN_AGG(Sales.Amount)' } }];
  let skipped = [];
  const measures = d => ossieToTmsl(d, { onSkip: s => skipped.push(s) }).model.tables.flatMap(t => (t.measures ?? []).map(m => m.name));
  assert.ok(!measures(doc).includes('x'));
  assert.match(skipped[0].why, /metric 'x' has no DAX expression, and its SQL is beyond what dax-sql reads/);
  // A FILTER clause reads: the aggregate's X form over the rows it keeps.
  const sales = doc.datasets.find(d => d.name === 'Sales'), [f1, f2] = sales.fields.filter(f => /^[A-Za-z_]+$/.test(f.name));
  doc.metrics = [{ name: 'z', expression: { sql: `SUM(Sales.${f1.name}) FILTER (WHERE Sales.${f2.name} IS NOT NULL)` } }];
  const z = ossieToTmsl(doc).model.tables.flatMap(t => t.measures ?? []).find(m => m.name === 'z');
  assert.match(z.expression, /^SUMX\(FILTER\('Sales', NOT ISBLANK\('Sales'\[/);
  // Another engine's metric alone (a Databricks window, say) beside DAX ones: the model reads, without it.
  doc.metrics = [
    { name: 'y', expression: { dialects: [{ dialect: 'SNOWFLAKE', expression: 'SUM(a)' }] } },
    { name: 'w', expression: { dialects: [{ dialect: 'DAX', expression: 'COUNTROWS(Sales)' }, { dialect: 'DATABRICKS', expression: 'COUNT(1)' }] } },
  ];
  skipped = [];
  const names = measures(doc);
  assert.ok(names.includes('w') && !names.includes('y'));
  assert.deepEqual(skipped.map(s => [s.kind, s.name, s.dataset, s.why]), [['metric', 'y', null, "metric 'y' has no DAX expression and no SQL"]]);
  // No onSkip: left out all the same.
  assert.ok(!ossieToTmsl(doc).model.tables.flatMap(t => (t.measures ?? []).map(m => m.name)).includes('y'));
});

test('Ossie window fields (LAG, framed SUM, RANK, OVER () / PARTITION BY) round-trip and compile', () => {
  const doc = {
    version: '0.3.0.dev0',
    name: 'm7_sales',
    datasets: [{ name: 'sales', source: 'samples.sales.orders', fields: [
      { name: 'amount', expression: { sql: 'amount' }, datatype: 'Decimal' },
      { name: 'order_date', expression: { sql: 'order_date' }, datatype: 'Date' },
      { name: 'region', expression: { sql: 'region' }, datatype: 'String' },
      { name: 'prior_order_amount', expression: { sql: 'LAG(amount) OVER (ORDER BY order_date NULLS LAST)' }, datatype: 'Decimal' },
      { name: 'running_total_amount', expression: { sql: 'SUM(amount) OVER (ORDER BY order_date NULLS LAST ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)' }, datatype: 'Decimal' },
      { name: 'amount_rank', expression: { sql: 'RANK() OVER (ORDER BY amount DESC)' }, datatype: 'Integer' },
      { name: 'pct_of_total', expression: { sql: 'amount / SUM(amount) OVER ()' }, datatype: 'Decimal' },
      { name: 'pct_of_region', expression: { sql: 'amount / SUM(amount) OVER (PARTITION BY region)' }, datatype: 'Decimal' },
    ] }],
  };
  const bim = ossieToTmsl(doc);
  const back = tmslToOssie(bim, doc.name);
  assert.deepEqual(
    back.datasets[0].fields.map(f => [f.name, f.expression]),
    doc.datasets[0].fields.map(f => [f.name, f.expression]),
  );
  const sql = createCompiler(tmslToModel(bim)).compile(
    `EVALUATE SELECTCOLUMNS('sales', "p", 'sales'[prior_order_amount], "r", 'sales'[running_total_amount], "k", 'sales'[amount_rank], "t", 'sales'[pct_of_total], "g", 'sales'[pct_of_region])`
  ).sql;
  assert.match(sql, /select/i);
});

// A Fabric semantic view's folder of Ossie files (#11), parsed by the caller: merged as Fabric
// merges on publish, it reads as the one document it was split from.
test('Ossie: a folder of files reads as the document it was split from, merged as Fabric merges', () => {
  const doc = tmslToOssie(contoso);
  const { datasets, relationships, metrics, ...top } = doc;
  const head = { version: doc.version, name: doc.name };
  const half = Math.ceil(datasets.length / 2);
  const folder = {
    'a/model.yaml': top,
    'b/datasets/1.yaml': { ...head, datasets: datasets.slice(0, half) },
    'b/datasets/2.yaml': { ...head, datasets: datasets.slice(half) },
    'c/relationships.yaml': { ...head, relationships },
    ...(metrics ? { 'd/metrics/all.yaml': { ...head, metrics } } : {}),
    'e/old.yml': { ...head, datasets: [{ name: 'Ignored' }] },
  };
  assert.deepEqual(ossieToTmsl(folder), ossieToTmsl(doc));
  assert.deepEqual(ossieToModel(folder).tables.size, ossieToModel(doc).tables.size);
  const input = (files, re) => assert.throws(() => ossieToTmsl(files), e => e.code === 'INPUT' && re.test(e.message), re);
  // A name defined twice, in two files: both named. A metric's name in any case.
  input({ ...folder, 'f/again.yaml': { ...head, datasets: [datasets[0]] } }, new RegExp(`dataset ${datasets[0].name} is in b/datasets/1\.yaml and f/again\.yaml`));
  if (metrics) input({ ...folder, 'f/m.yaml': { ...head, metrics: [{ ...metrics[0], name: metrics[0].name.toUpperCase() }] } }, /metric .* is in d\/metrics\/all\.yaml and f\/m\.yaml/);
  input({ ...folder, 'f/x.yaml': { name: doc.name, datasets: [] } }, /f\/x\.yaml has no version/);
  input({ ...folder, 'f/x.yaml': { ...head, description: 'another' }, 'a/model.yaml': { ...top, description: 'one' } }, /description differs/);
  input({ 'model.yaml': 'version: 1' }, /is text: parse its YAML first/);
  input({ 'old.yml': head }, /no \.yaml file/);
});

// Where a Direct Lake model's tables are (#13): by GUIDs from a shared expression, or by name in
// the model's workspace (an Ossie source item.schema.table); and how the model stores them.
// Direct Lake over a Fabric SQL endpoint, and the tables nothing places (#30).
test('directLakeTables: a Direct Lake table over a SQL endpoint; unplacedTables: those nothing places', () => {
  // The host's second label: the workspace GUID's bytes in base32, the first three groups little-endian.
  const host = 'xpkymsttihxelp6vuo2w5ywt2u-ceircejceiztgrcekvkvkvkvku.datawarehouse.fabric.microsoft.com';
  const part = (entityName, extra = {}) => [{ name: entityName, ...extra.p, source: { type: 'entity', entityName, expressionSource: 'DatabaseQuery', ...extra.s } }];
  const bim = { model: { defaultMode: 'directLake', expressions: [
    { name: 'DatabaseQuery', kind: 'm', expression: ['let', `\tdatabase = Sql.Database("${host}", "AAAAAAAA-0000-0000-0000-000000000001")`, 'in', '\tdatabase'] },
    { name: 'ByName', kind: 'm', expression: `Sql.Database("${host}", "my_database")` },
  ], tables: [
    { name: 'duid', partitions: part('duid') },
    { name: 'price', partitions: part('price', { s: { schemaName: 'aemo' }, p: { mode: 'directLake' } }) },
    { name: 'imported', partitions: part('imported', { p: { mode: 'import' } }) },
    { name: 'named', partitions: part('named', { s: { expressionSource: 'ByName' } }) },
    { name: 'sales', partitions: [{ name: 'sales', source: { type: 'entity', entityName: 'sales', schemaName: 'dbo' } }] },
    { name: 'bare', partitions: [{ name: 'bare', source: { type: 'entity', entityName: '"Bare T"' } }] },
    { name: 'lake', partitions: [{ name: 'lake', source: { type: 'entity', entityName: 'x', schemaName: 'nem.dbo' } }] },
    { name: 'calc', partitions: [{ name: 'calc', source: { type: 'calculated', expression: '{1}' } }] },
  ] } };
  const tables = directLakeTables(bim);
  const ws = '11111111-2222-3333-4444-555555555555', endpoint = 'aaaaaaaa-0000-0000-0000-000000000001';
  assert.deepEqual(tables.get('duid'), { workspace: ws, endpoint, schema: 'dbo', entity: 'duid', viaSqlEndpoint: true });
  assert.deepEqual(tables.get('price'), { workspace: ws, endpoint, schema: 'aemo', entity: 'price', viaSqlEndpoint: true });
  for (const t of ['imported', 'named', 'sales', 'bare', 'calc']) assert.equal(tables.has(t), false, t);
  assert.deepEqual(tables.get('lake'), { item: 'nem', schema: 'dbo', entity: 'x', inWorkspace: true });
  // What nothing places: an entity of no expression, no item.schema.
  assert.deepEqual([...unplacedTables(bim)], [['sales', { schema: 'dbo', entity: 'sales' }], ['bare', { schema: 'dbo', entity: 'Bare T' }]]);
  // A Fabric semantic view read with no catalog: its every table.
  const view = ossieToTmsl({ version: '0.3.0.dev0', name: 'v', datasets: [{ name: 'sales', source: 'dbo.sales', fields: [{ name: 'a', expression: { sql: 'a' } }] }] });
  assert.deepEqual([...unplacedTables(view)], [['sales', { schema: 'dbo', entity: 'sales' }]]);
  assert.equal(unplacedTables(ossieToTmsl({ version: '0.3.0.dev0', name: 'v', datasets: [{ name: 'sales', source: 'dbo.sales', fields: [{ name: 'a', expression: { sql: 'a' } }] }] }, { catalog: 'nem' })).size, 0);
});

test('directLakeTables and storageMode read where a model\'s data is from its TMSL alone', () => {
  const ws = '11111111-2222-3333-4444-555555555555', lh = 'AAAAAAAA-2222-3333-4444-555555555555';
  const bim = { model: {
    defaultMode: 'directLake',
    expressions: [{ name: 'DatabaseQuery', expression: ['let', `database = AzureStorage.DataLake("https://onelake.dfs.fabric.microsoft.com/${ws}/${lh}", [HierarchicalNavigation=true])`, 'in database'] }],
    tables: [
      { name: 'Sales', partitions: [{ mode: 'directLake', source: { type: 'entity', expressionSource: 'DatabaseQuery', schemaName: 'gold', entityName: 'fact_sales' } }] },
      { name: 'Dim', partitions: [{ source: { type: 'entity', expressionSource: 'DatabaseQuery' } }] },
      { name: 'V', partitions: [{ source: { type: 'entity', schemaName: '"my lh".dbo', entityName: 'v' } }] },
      { name: 'Bare', partitions: [{ source: { type: 'entity', schemaName: 'dbo', entityName: 'b' } }] },
      { name: 'Calc', partitions: [{ source: { type: 'calculated', expression: '{1}' } }] },
    ] } };
  assert.deepEqual([...directLakeTables(bim)], [
    ['sales', { workspace: ws, item: lh.toLowerCase(), schema: 'gold', entity: 'fact_sales' }],
    ['dim', { workspace: ws, item: lh.toLowerCase(), schema: 'dbo', entity: 'Dim' }],
    ['v', { item: 'my lh', schema: 'dbo', entity: 'v', inWorkspace: true }],
  ]);
  assert.equal(storageMode(bim), 'directlake');
  assert.equal(storageMode(bim.model), 'directlake', 'the model itself too');
  assert.equal(storageMode({ model: { tables: [{ partitions: [{}] }] } }), 'import', 'no mode: import');
  assert.equal(storageMode({ model: { tables: [{ partitions: [{ mode: 'directQuery' }] }, { partitions: [{ mode: 'import' }] }] } }), 'composite');
  assert.equal(storageMode({ model: { defaultMode: 'dual', tables: [{ partitions: [{ mode: 'default' }] }] } }), 'dual');
});

// One reader for a model's file or folder (#14): the format its path says, a BOM dropped, the
// caller's YAML parser for Ossie, INPUT errors naming the file.
// Which files of a folder readModel reads (#35), for a host to read only those.
test('modelFiles: the files of a folder readModel reads, [] for a folder it refuses', () => {
  const pbip = ['definition.pbism', '.platform', 'diagramLayout.json', 'definition/model.tmdl', 'definition/tables/Sales.tmdl', 'notes.yaml'];
  assert.deepEqual(modelFiles(pbip), ['definition/model.tmdl', 'definition/tables/Sales.tmdl']);
  assert.deepEqual(modelFiles(['model.yaml', 'old.yml', 'datasets/a.yaml', 'logo.png']), ['model.yaml', 'datasets/a.yaml']);
  assert.deepEqual(modelFiles(['a.csv', 'b.yml', 'c.parquet']), []);
  assert.throws(() => modelFiles('x.tmdl'), e => e.code === 'INPUT');
  // readModel reads exactly those: the rest of the folder given or not, the same model.
  const tmdl = 'model Model\n\tculture: en-US\n\ntable Sales\n\tcolumn Amount\n\t\tdataType: double\n';
  const all = { 'definition.pbism': '{', 'definition/model.tmdl': tmdl, 'notes.yaml': 'x: [' };
  const only = Object.fromEntries(modelFiles(Object.keys(all)).map(p => [p, all[p]]));
  assert.deepEqual(readModel('m', all), readModel('m', only));
});

test('readModel reads a .bim, a .tmdl, an Ossie .yaml and a folder of either, and says what it cannot', () => {
  const bom = '﻿';
  const input = (f, re) => assert.throws(f, e => e.code === 'INPUT' && re.test(e.message), re);
  // TMSL, with Visual Studio's BOM.
  assert.deepEqual(readModel('m.bim', bom + JSON.stringify(contoso)), { bim: contoso, skipped: [] });
  input(() => readModel('m.bim', '{ not json'), /m\.bim is not a TMSL model/);
  // TMDL: a file, and a folder (only its .tmdl files read).
  const tmdl = 'model Model\n\tculture: en-US\n\ntable Sales\n\tmeasure Total = SUM(Sales[Amount])\n\tcolumn Amount\n\t\tdataType: double\n\t\tsourceColumn: Amount\n';
  const one = readModel('m.tmdl', bom + tmdl).bim;
  assert.equal(one.model.tables[0].name, 'Sales');
  assert.deepEqual(readModel('def', { 'model.tmdl': 'model Model\n\tculture: en-US\n', 'tables/Sales.tmdl': tmdl.split('\n\n')[1], 'README.md': '# not read' }).bim.model.tables[0].measures[0].name, 'Total');
  // Ossie: parsed by the caller's parser; one document, and a folder of .yaml files.
  const doc = tmslToOssie(contoso);
  const fromDoc = ossieToTmsl(doc);
  assert.deepEqual(readModel('m.ossie.yaml', bom + stringify(doc), { parseYaml: parse }).bim, fromDoc);
  const { datasets, relationships, ...top } = doc, head = { version: doc.version, name: doc.name };
  const folder = { 'model.yaml': stringify(top), 'ds.yaml': stringify({ ...head, datasets }), 'rels.yaml': stringify({ ...head, relationships }), 'old.yml': 'not: read' };
  assert.deepEqual(readModel('Semantic Views/m', folder, { parseYaml: parse }).bim.model.tables.length, fromDoc.model.tables.length);
  input(() => readModel('m.yaml', stringify(doc)), /parses with the caller's parseYaml/);
  input(() => readModel('m.yaml', 'a: [', { parseYaml: parse }), /m\.yaml is not YAML/);
  input(() => readModel('m.yaml', 'a: 1', { parseYaml: parse }), /m\.yaml is not an Apache Ossie model: YAML with no datasets/);
  // Metrics dax-sql cannot read are skipped and said; a model left with none is refused.
  const other = { version: doc.version, name: 'o', datasets: [{ name: 't', source: 'dbo.t', fields: [{ name: 'x', expression: { sql: 'x' } }],
    metrics: [{ name: 'm', expression: { dialects: [{ dialect: 'SNOWFLAKE', expression: 'SUM(x)' }] } }] }] };
  input(() => readModel('o.yaml', stringify(other), { parseYaml: parse }), /o\.yaml: none of its metrics can be read: metric 'm'/);
  // What is no model.
  input(() => readModel('m.csv', 'a,b'), /m\.csv: a model is read from/);
  input(() => readModel('dir', { 'a.txt': 'x' }), /the folder has no \.tmdl or \.yaml file/);
  input(() => readModel('dir', [1]), /a model is a file's text, or a folder/);
});

// What a Fabric semantic view leaves to the platform (#20): a dataset's columns when it lists no
// fields, and the lakehouse a source named schema.table alone is read in.
test('ossieToTmsl: a dataset with no fields has its source\'s columns (columnsOf), and a schema.table source the catalog\'s', () => {
  const doc = { version: '0.3.0.dev0', name: 'v', datasets: [
    { name: 'sales', source: 'dbo.sales', primary_key: ['id'], metrics: [{ name: 'Total', expression: { sql: 'SUM(amount)' } }] },
    { name: 'cust', source: 'customers', fields: [{ name: 'cid', expression: { sql: 'cid' }, datatype: 'Integer' }] },
    { name: 'dim', source: 'lh.dbo.dim' },
  ], relationships: [{ name: 'r', from: 'sales', from_columns: ['cust_id'], to: 'cust', to_columns: ['cid'] }] };
  assert.deepEqual(ossieSources(doc), [{ dataset: 'sales', source: 'dbo.sales', catalog: null, schema: 'dbo', entity: 'sales' }, { dataset: 'dim', source: 'lh.dbo.dim', catalog: 'lh', schema: 'dbo', entity: 'dim' }]);
  // Where each table is, as ossieToTmsl places it: the catalog given, a source named in full, quotes undone.
  assert.deepEqual(ossieSources(doc, { catalog: 'nem' }).map(s => s.catalog), ['nem', 'lh']);
  assert.deepEqual(ossieSources({ version: '0.3.0.dev0', name: 'q', datasets: [{ name: 'x', source: '"my lake"."s 1"."T"' }, { name: 'y', source: 'alone' }] }),
    [{ dataset: 'x', source: '"my lake"."s 1"."T"', catalog: 'my lake', schema: 's 1', entity: 'T' }, { dataset: 'y', source: 'alone', catalog: null, schema: 'dbo', entity: 'alone' }]);
  const asked = [], skipped = [];
  const columns = { sales: [{ name: 'id', type: 'BIGINT' }, { name: 'amount', type: 'DECIMAL(18,2)' }, { name: 'at', type: 'TIMESTAMP WITH TIME ZONE' }, { name: 'cust_id', type: 'long' }, { name: 'tags', type: 'VARCHAR[]' }, { name: 'meta', type: 'STRUCT(a INT)' }] };
  const bim = ossieToTmsl(doc, { catalog: 'nem', columnsOf: s => { asked.push(s); return columns[s.dataset] ?? null; }, onSkip: s => skipped.push(s) });
  assert.deepEqual(asked, ossieSources(doc, { catalog: 'nem' }), 'asked of the datasets with no fields, where each is');
  const t = n => bim.model.tables.find(x => x.name === n);
  assert.deepEqual(t('sales').columns.map(c => [c.name, c.dataType, c.sourceColumn, !!c.isKey]),
    [['id', 'int64', 'id', true], ['amount', 'decimal', 'amount', false], ['at', 'dateTime', 'at', false], ['cust_id', 'int64', 'cust_id', false]]);
  assert.deepEqual(skipped.map(s => [s.kind, s.dataset, s.name]), [['field', 'sales', 'tags'], ['field', 'sales', 'meta']]);
  // schema.table alone, and table alone: in the catalog; one named in full stays where it says.
  assert.equal(t('sales').partitions[0].source.schemaName, '"nem"."dbo"');
  assert.equal(t('cust').partitions[0].source.schemaName, '"nem"."dbo"');
  assert.equal(t('dim').partitions[0].source.schemaName, 'lh.dbo');
  // No columnsOf (or null): the key and relationship columns as text, so the model holds.
  const bare = ossieToTmsl(doc);
  assert.deepEqual(bare.model.tables[0].columns.map(c => [c.name, c.dataType]), [['id', 'string'], ['cust_id', 'string']]);
  assert.equal(bare.model.tables[0].partitions[0].source.schemaName, 'dbo', 'no catalog: as before');
  createCompiler(tmslToModel(bare)).compile('EVALUATE ROW("n", COUNTROWS(sales))');
  assert.ok(createCompiler(tmslToModel(bim)).compile('EVALUATE ROW("t", [Total])').sql, 'its metric reads a column columnsOf gave');
  assert.match(createCompiler(tmslToModel(bim)).compile('EVALUATE dim').sql, /FROM "lh"."dbo"."dim"/, 'a schema of a path, each name its own');
  // The engine's type names.
  const want = { BIGINT: 'int64', HUGEINT: 'int64', integer: 'int64', 'DOUBLE': 'double', real: 'double', 'NUMERIC(10,2)': 'decimal', BOOLEAN: 'boolean', date: 'dateTime', datetime2: 'dateTime', 'VARCHAR(20)': 'string', uuid: 'string', BLOB: null, 'MAP(VARCHAR, INT)': null, INTERVAL: null };
  for (const [k, v] of Object.entries(want)) assert.equal(tmslType(k), v, k);
  assert.throws(() => ossieToTmsl(doc, { columnsOf: 'x' }), e => e.code === 'INPUT');
});

// A Fabric semantic view read as Fabric's Publish reads it (#25): lenient, its metrics in Metrics.
test("ossieToTmsl as 'fabric': a semantic view as the model Fabric's Publish makes of it, what it left out said", () => {
  const dax = e => ({ dialects: [{ dialect: 'DAX', expression: e }] });
  const files = {
    'datasets.yaml': { version: '0.2.0.dev0', name: 'nem', description: 'NEM', datasets: [
      { name: 'sales', source: 'dbo.sales', fields: [{ name: 'ignored' }], metrics: [{ name: 'Own', expression: dax('1') }] },
      { name: 'cust', source: 'dbo.customers' },
      { name: 'CUST', source: 'dbo.other' },
      { name: 'far', source: 'lh.dbo.far' },
    ] },
    'relationships.yaml': { version: '0.3.0.dev0', name: 'nem', relationships: [
      { name: 'r', from: 'Sales', from_columns: ['cust_id'], to: 'cust', to_columns: ['cid'] },
      { name: 'R', from: 'sales', from_columns: ['cust_id'], to: 'cust', to_columns: ['cid'] },
      { name: 'two', from: 'sales', from_columns: ['a', 'b'], to: 'cust', to_columns: ['c', 'd'] },
      { name: 'lost', from: 'sales', from_columns: ['x'], to: 'far', to_columns: ['y'] },
    ] },
    'metrics.yaml': { version: '0.2.0.dev0', name: 'nem', metrics: [
      { name: 'Total', description: 'all of it', expression: dax('SUM(sales[amount])') },
      { name: 'total', expression: dax('0') },
      { name: 'Cust', expression: dax('1') },
      { name: 'SqlOnly', expression: { dialects: [{ dialect: 'OSSIE_SQL_2026', expression: 'SUM(amount)' }] } },
    ] },
    'notes.yml': { version: '9' },
  };
  const columns = { sales: [{ name: 'cust_id', type: 'BIGINT' }, { name: 'amount', type: 'DECIMAL(18,2)' }, { name: 'tags', type: 'VARCHAR[]' }],
    cust: [{ name: 'cid', type: 'long' }, { name: 'name', type: 'VARCHAR' }] };
  const asked = [], skipped = [];
  const columnsOf = s => { asked.push(s); return columns[s.dataset] ?? []; };
  assert.deepEqual(ossieSources(files, { as: 'fabric', catalog: 'nem' }), [{ dataset: 'sales', source: 'dbo.sales', catalog: 'nem', schema: 'dbo', entity: 'sales' }, { dataset: 'cust', source: 'dbo.customers', catalog: 'nem', schema: 'dbo', entity: 'customers' }]);
  const bim = ossieToTmsl(files, { as: 'fabric', catalog: 'nem', columnsOf, onSkip: s => skipped.push(s) });
  assert.deepEqual(asked, ossieSources(files, { as: 'fabric', catalog: 'nem' }), 'every dataset kept, its fields or not');
  assert.equal(bim.name, 'nem');
  assert.equal(bim.model.description, 'NEM');
  assert.deepEqual(bim.model.tables.map(t => t.name), ['sales', 'cust', 'Metrics']);
  const sales = bim.model.tables[0];
  assert.deepEqual(sales.columns.map(c => [c.name, c.dataType, c.sourceColumn]), [['cust_id', 'int64', 'cust_id'], ['amount', 'decimal', 'amount']]);
  assert.deepEqual(sales.partitions, [{ name: 'sales', mode: 'directLake', source: { type: 'entity', entityName: 'sales', schemaName: '"nem"."dbo"' } }]);
  assert.deepEqual(bim.model.tables[2].measures, [{ name: 'Total', description: 'all of it', expression: 'SUM(sales[amount])' }]);
  assert.deepEqual(bim.model.relationships, [{ name: 'r', fromTable: 'sales', fromColumn: 'cust_id', toTable: 'cust', toColumn: 'cid' }]);
  assert.deepEqual(skipped.map(s => [s.kind, s.name, s.file]), [
    ['dataset', 'CUST', 'datasets.yaml'], ['dataset', 'far', 'datasets.yaml'], ['metric', 'Own', 'datasets.yaml'],
    ['relationship', 'R', 'relationships.yaml'], ['relationship', 'two', 'relationships.yaml'], ['relationship', 'lost', 'relationships.yaml'],
    ['metric', 'total', 'metrics.yaml'], ['metric', 'Cust', 'metrics.yaml'], ['metric', 'SqlOnly', 'metrics.yaml'],
    ['field', 'tags', null],
  ]);
  assert.ok(skipped.every(s => typeof s.why === 'string' && s.why.includes(s.name)));
  const { sql } = createCompiler(tmslToModel(bim)).compile('EVALUATE SUMMARIZECOLUMNS(cust[name], "t", [Total])');
  assert.match(sql, /"nem"\."dbo"\."sales"/);
  // readModel: a folder's texts, a Fabric view's whose metrics are all left out still opens.
  const texts = Object.fromEntries(Object.entries(files).map(([p, d]) => [p, stringify(d)]));
  assert.deepEqual(readModel('Semantic Views/nem', texts, { parseYaml: parse, as: 'fabric', catalog: 'nem', columnsOf: s => columns[s.dataset] ?? [] }).bim, bim);
  const noDax = { 'm.yaml': { version: '0.2.0.dev0', name: 'v', datasets: [{ name: 'sales', source: 'dbo.sales' }], metrics: [{ name: 'S', expression: { sql: 'SUM(amount)' } }] } };
  assert.equal(readModel('v', Object.fromEntries(Object.entries(noDax).map(([p, d]) => [p, stringify(d)])), { parseYaml: parse, as: 'fabric', columnsOf: () => columns.sales }).skipped.map(x => x.name).join(), 'S,tags');
  // What leaves nothing to open: another version, a dataset with no columns, no columnsOf, a bad as.
  const input = (f, re) => assert.throws(f, e => e.code === 'INPUT' && re.test(e.message), re);
  input(() => ossieToTmsl({ ...files, 'x.yaml': { version: '0.1', name: 'nem' } }, { as: 'fabric', columnsOf }), /x\.yaml is version 0\.1: a Fabric semantic view is 0\.2\.0\.dev0 or 0\.3\.0\.dev0/);
  input(() => ossieToTmsl(files, { as: 'fabric', columnsOf: s => (s.dataset === 'cust' ? [] : columns.sales) }), /the dataset cust: its source dbo\.customers/);
  input(() => ossieToTmsl(files, { as: 'fabric' }), /as 'fabric' reads each dataset's columns by columnsOf/);
  input(() => ossieToTmsl(files, { as: 'Fabric', columnsOf }), /as is 'fabric'/);
  // Not given: the strict reader, as before.
  input(() => ossieToTmsl(files), /dataset CUST is in datasets\.yaml|metric total is in/);
});

// What Fabric's Publish refuses, by where it is (#27), against what it reads (#29).
test("fabricRefusals: what Fabric's Publish refuses in a view, by file and path; onSkip says the path too", () => {
  const dax = e => ({ dialects: [{ dialect: 'DAX', expression: e }] });
  const files = {
    'a.yaml': { version: '0.3.0.dev0', name: 'v', datasets: [
      { name: 'sales', source: 'dbo.sales', fields: [{ name: 'x', expression: { dialects: [{ dialect: 'OSSIE_SQL_2026', expression: 'x' }] } }] },
      { name: 'cust', source: 'lh.dbo.customers' },
    ], nonportable_extensions: [{ vendor_name: 'POWER_BI', data: {} }] },
    'b.yaml': { version: '0.2.0.dev0', name: 'v', datasets: [{ name: 'SALES', source: 'dbo.other' }],
      relationships: [{ name: 'r', from: 'sales', from_columns: ['a', 'b'], to: 'cust', to_columns: ['c'], description: 'd' }],
      metrics: [{ name: 'Total', expression: dax('1') }, { name: 'cust', expression: { dialects: [] } }, { name: 'S', expression: { dialects: [{ dialect: 'ANSI_SQL', expression: 'SUM(x)' }] } }] },
    'c.yaml': { version: '0.2.0.dev0', name: 'v', datasets: [] },
  };
  const got = fabricRefusals(files).map(r => [r.file, r.path.join('/')]);
  assert.deepEqual(got, [
    ['a.yaml', 'version'], ['a.yaml', 'datasets/0/fields/0/expression/dialects/0/dialect'], ['a.yaml', 'nonportable_extensions'],
    ['b.yaml', 'metrics/1/expression/dialects'],
    ['c.yaml', 'datasets'],
    ['b.yaml', 'datasets/0/name'],
    ['a.yaml', 'datasets/1/source'],
    ['b.yaml', 'relationships/0/from_columns'], ['b.yaml', 'relationships/0/to'], ['b.yaml', 'relationships/0/description'],
    ['b.yaml', 'metrics/1/name'],
  ]);
  assert.ok(fabricRefusals(files).every(r => typeof r.why === 'string' && /Publish/.test(r.why)));
  // ANSI_SQL is a name Publish knows (and leaves out): not refused. A view it takes: none.
  assert.deepEqual(fabricRefusals({ 'v.yaml': { version: '0.2.0.dev0', name: 'v', datasets: [{ name: 'sales', source: 'dbo.sales' }],
    metrics: [{ name: 'S', expression: { dialects: [{ dialect: 'ANSI_SQL', expression: 'SUM(x)' }, { dialect: 'DAX', expression: '1' }] } }] } }), []);
  // onSkip: the same paths, where the model leaves a part out.
  const skipped = [];
  ossieToTmsl(files, { as: 'fabric', columnsOf: () => [{ name: 'a', type: 'BIGINT' }], onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped.filter(s => s.kind !== 'field').map(s => [s.file, s.path.join('/')]), [
    ['b.yaml', 'datasets/0/name'], ['a.yaml', 'datasets/1/source'], ['b.yaml', 'relationships/0/from_columns'],
    ['b.yaml', 'metrics/1/expression'], ['b.yaml', 'metrics/2/expression'],
  ]);
  // What Publish reads, said beside what dax-sql reads.
  assert.equal(OSSIE.dialects.standard, 'OSSIE_SQL_2026');
  assert.equal(OSSIE.publish.version, '0.2.0.dev0');
  assert.deepEqual([...OSSIE.publish.reads], ['DAX']);
  assert.ok(OSSIE.publish.dialects.includes('ANSI_SQL') && !OSSIE.publish.dialects.includes('OSSIE_SQL_2026'));
  assert.ok(Object.isFrozen(OSSIE.publish) && Object.isFrozen(OSSIE.publish.dialects));
});

// A quoted table name (#28): TMSL's entityName is the name itself, and so is directLakeTables'.
test('a source\'s quoted table name is its name in TMSL, quoted again as Ossie and as SQL', () => {
  const doc = { version: '0.3.0.dev0', name: 'v', datasets: [
    { name: 'duid', source: '"my lake".dbo."DUID list"', fields: [{ name: 'id', datatype: 'Integer', expression: { sql: 'id' } }] }] };
  const bim = ossieToTmsl(doc);
  assert.deepEqual(bim.model.tables[0].partitions[0].source, { type: 'entity', entityName: 'DUID list', schemaName: '"my lake".dbo' });
  assert.deepEqual(directLakeTables(bim).get('duid'), { item: 'my lake', schema: 'dbo', entity: 'DUID list', inWorkspace: true });
  assert.equal(tmslToOssie(bim, 'v').datasets[0].source, '"my lake".dbo."DUID list"');
  assert.match(createCompiler(tmslToModel(bim)).compile('EVALUATE duid').sql, /FROM "my lake"\."dbo"\."DUID list" AS/);
  // A TMSL written with the quotes kept (dax-sql before): read the same.
  const old = { model: { tables: [{ name: 'duid', partitions: [{ source: { type: 'entity', entityName: '"DUID list"', schemaName: '"my lake".dbo' } }] }] } };
  assert.deepEqual(directLakeTables(old).get('duid'), { item: 'my lake', schema: 'dbo', entity: 'DUID list', inWorkspace: true });
});

// What the reader is written for, said: the spec's version and commit, the versions and dialects.
test('OSSIE: the spec version, the Ossie commit checked, what is read; another version refused', () => {
  assert.equal(tmslToOssie(contoso).version, OSSIE.version);
  assert.match(OSSIE.commit, /^[0-9a-f]{40}$/);
  assert.deepEqual([...OSSIE.reads], ['0.3.0.dev0', '0.2.0.dev0']);
  assert.deepEqual([...OSSIE.fabric], ['0.2.0.dev0', '0.3.0.dev0']);
  assert.deepEqual([...OSSIE.dialects.writes], ['DAX', 'OSSIE_SQL_2026']);
  assert.ok(Object.isFrozen(OSSIE) && Object.isFrozen(OSSIE.reads) && Object.isFrozen(OSSIE.dialects.reads));
  const doc = tmslToOssie(contoso);
  for (const v of OSSIE.reads) ossieToTmsl({ ...doc, version: v });
  const input = (f, re) => assert.throws(f, e => e.code === 'INPUT' && re.test(e.message), re);
  input(() => ossieToTmsl({ ...doc, version: '0.4.0.dev0' }), /the document is Ossie version 0.4.0.dev0: dax-sql reads 0.3.0.dev0 and 0.2.0.dev0$/);
  input(() => ossieToTmsl({ version: '0.1.1', semantic_model: [] , datasets: [] }), /version 0.1.1: .*OSI 0.1, a list of semantic_model/);
  input(() => ossieToTmsl({ 'a.yaml': { ...doc, version: '1.0' } }), /Ossie folder: a.yaml is Ossie version 1.0/);
  input(() => readModel('m.yaml', stringify({ ...doc, version: '1.0' }), { parseYaml: parse }), /version 1.0/);
});

// A model's format from its text (#23), no parse: what a host sniffs before reading a file.
test('formatOf: a model file\'s format from its path and text, null for what is no model', () => {
  const tmdl = 'model Model\n\tculture: en-US\n\ntable Sales\n\tcolumn Amount\n\t\tdataType: double\n';
  assert.equal(formatOf('m.bim', JSON.stringify(contoso)), 'tmsl');
  assert.equal(formatOf('m.json', JSON.stringify(contoso)), 'tmsl', 'by its text');
  assert.equal(formatOf('m.ossie.yaml', stringify(tmslToOssie(contoso))), 'ossie');
  assert.equal(formatOf('schema.yml', 'version: 2\nmodels:\n  - name: x\n'), null, 'a dbt schema.yml');
  assert.equal(formatOf('m.tmdl', tmdl), 'tmdl');
  assert.equal(formatOf('m.tmdl', 'createOrReplace\n\tdatabase X\n\t\tmodel Model\n\t\t\ttable T\n'), 'tmdl');
  assert.equal(formatOf('tables/Sales.tmdl', tmdl.split('\n\n')[1]), null, 'one table of a project folder');
  assert.equal(formatOf('model.tmdl', 'model Model\n\tculture: en-US\n'), null, 'the model\'s settings alone');
  assert.equal(formatOf('notes.txt', 'hello'), null);
  // readModel says which: one file of a project, YAML that is no model.
  assert.throws(() => readModel('tables/Sales.tmdl', tmdl.split('\n\n')[1]), e => e.code === 'INPUT' && /one file of a Power BI project/.test(e.message));
  assert.equal(readModel('model.json', JSON.stringify(contoso)).bim.name, contoso.name, 'any path, by its text');
});

test('ossieToTmsl: a document that lacks what the reader goes by, or names a type or cardinality Ossie has none of, is an INPUT error', () => {
  const v = OSSIE.version, d = { name: 'T', source: 'dbo.t', fields: [{ name: 'k', datatype: 'Integer', expression: { sql: 'k' } }] };
  const input = (doc, re) => assert.throws(() => ossieToTmsl({ version: v, name: 'm', ...doc }), e => e.code === 'INPUT' && re.test(e.message), re);
  input({}, /Ossie: the document has no datasets list$/);
  input({ datasets: [{ source: 'dbo.t' }] }, /a dataset has no name$/);
  input({ datasets: [{ name: 'T' }] }, /dataset 'T': no source$/);
  input({ datasets: [{ ...d, fields: [{ name: 'k', datatype: 'Number', expression: { sql: 'k' } }] }] }, /field 'T\.k': datatype 'Number' is none of Ossie's/);
  input({ datasets: [d], relationships: [{ name: 'r', from: 'T', to: 'T' }] }, /relationship 'r': no from_columns$/);
  input({ datasets: [d], relationships: [{ name: 'r', from: 'T', to: 'T', from_columns: ['k', 'k'], to_columns: ['k', 'k'] }] }, /relationship 'r': TMSL joins one column$/);
  input({ datasets: [d], relationships: [{ name: 'r', from: 'T', to: 'T', from_columns: ['k'], to_columns: ['k'], cardinality: 'ManyToMany' }] }, /cardinality 'ManyToMany' is none of Ossie's \(ManyToOne, OneToMany, OneToOne\)$/);
  input({ datasets: [d], metrics: [{ name: 'n', expression: { nonportable_dialects: [{ dialect: 'DAX', expression: 'COUNTROWS(T)' }] }, nonportable_extensions: [{ vendor_name: 'POWER_BI', data: { table: 'Nowhere' } }] }] }, /metric 'n': the model has no table 'Nowhere'$/);
  // A time of day is a dateTime; a type outside the portable ones is not known.
  const cols = ossieToTmsl({ version: v, name: 'm', datasets: [{ ...d, fields: [{ name: 'a', datatype: 'Time', expression: { sql: 'a' } }, { name: 'b', datatype: 'Opaque', expression: { sql: 'b' } }] }] }).model.tables[0].columns;
  assert.deepEqual(cols.map(c => c.dataType), ['dateTime', undefined]);
});

test('Ossie SQL: an aggregate FILTER can read a related dimension without filtering other metrics (dax-sql-duckdb#24)', async () => {
  const doc = {
    version: OSSIE.version, name: 'tpcds_semantic_model',
    datasets: [
      { name: 'store_sales', source: 'store_sales', fields: [
        { name: 'ss_customer_sk', datatype: 'Integer', expression: { sql: 'ss_customer_sk' } },
        { name: 'ss_sales_price', datatype: 'Decimal', expression: { sql: 'ss_sales_price' } },
      ] },
      { name: 'customer', source: 'customer', primary_key: ['c_customer_sk'], fields: [
        { name: 'c_customer_sk', datatype: 'Integer', expression: { sql: 'c_customer_sk' } },
        { name: 'c_first_name', datatype: 'String', expression: { sql: 'c_first_name' } },
      ] },
    ],
    relationships: [{ name: 'buyer', from: 'store_sales', to: 'customer', from_columns: ['ss_customer_sk'], to_columns: ['c_customer_sk'] }],
    metrics: [
      { name: 'dans', datatype: 'Decimal', expression: { dialects: [
        { dialect: 'OSSIE_SQL_2026', expression: "SUM (store_sales.ss_sales_price) filter(where (customer.c_first_name = 'Dan'))" },
      ] } },
      { name: 'buyers', expression: { sql: `COUNT(DISTINCT store_sales.ss_customer_sk)
        FILTER (WHERE UPPER(customer.c_first_name) = 'DAN' AND store_sales.ss_sales_price > 10)` } },
      { name: 'others', expression: { sql: "SUM(store_sales.ss_sales_price) FILTER (WHERE customer.c_first_name <> 'Dan')" } },
      { name: 'total', expression: { sql: 'SUM(store_sales.ss_sales_price)' } },
    ],
  };
  const c = createCompiler(ossieToModel(doc, { onSkip: s => { throw new Error(s.why); } }));
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE customer(c_customer_sk INT, c_first_name VARCHAR);
      INSERT INTO customer VALUES (1, 'Dan'), (2, 'Jo'), (3, 'Dan');
      CREATE TABLE store_sales(ss_customer_sk INT, ss_sales_price DECIMAL(10,2));
      INSERT INTO store_sales VALUES (1, 12.50), (1, 14), (2, 20), (3, 5), (99, 4);`);
    const run = async sql => (await con.runAndReadAll(c.compileStatement(sql, doc.name).sql)).getRowsJS();
    assert.deepEqual(await run('select agg(dans) from tpcds_semantic_model group by all;'), [[31.5]]);
    assert.deepEqual(await run('SELECT AGG(buyers), AGG(others), AGG(total) FROM tpcds_semantic_model GROUP BY ALL'), [[1n, 20, 55.5]]);
    assert.deepEqual(await run(`SELECT store_sales.ss_customer_sk, AGG(dans), AGG(total)
      FROM tpcds_semantic_model GROUP BY ALL ORDER BY 1`),
      [[1n, 26.5, 26.5], [2n, null, 20], [3n, 5, 5], [99n, null, 4]]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
  const disconnected = createCompiler(ossieToModel({ ...doc, relationships: [] }));
  assert.throws(() => disconnected.compile('SELECT AGG(dans) FROM tpcds_semantic_model GROUP BY ALL'),
    e => e.code === 'SEMANTIC' && /customer/.test(e.message));
});

test('Ossie SQL: NULL arithmetic and integer GROUPING flags in a mixed model', async () => {
  const model = ossieToModel({
    version: OSSIE.version, name: 'targets',
    datasets: [{
      name: 'targets', source: 'targets', primary_key: ['city'],
      fields: [
        { name: 'city', datatype: 'String', expression: { sql: 'city' } },
        { name: 'target', datatype: 'Integer', expression: { sql: 'target' } },
        { name: 'missing', datatype: 'Integer', expression: { sql: 'NULL - 1' } },
        { name: 'adjusted', datatype: 'Integer', expression: { sql: 'target - 1' } },
      ],
      metrics: [{ name: 'native', expression: { nonportable_dialects: [{ dialect: 'DAX', expression: 'BLANK() - 1' }] } }],
    }],
  }, { onSkip: s => { throw new Error(s.why); } });
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE targets(city VARCHAR, target BIGINT); INSERT INTO targets VALUES ('A', NULL), ('B', 5)`);
    const c = createCompiler(model);
    const run = async text => (await con.runAndReadAll(c.compileStatement(text, 'm').sql)).getRowsJS();
    assert.deepEqual(await run('SELECT city, missing, adjusted, AGG(native) AS n FROM m GROUP BY ALL ORDER BY city'),
      [['A', null, null, -1], ['B', null, 4n, -1]]);
    const rollup = 'SELECT city, GROUPING(city) AS g FROM m GROUP BY ROLLUP(city) ORDER BY g, city';
    assert.deepEqual((await con.runAndReadAll(c.compile(rollup).sql)).getRowsJS(),
      [['A', false], ['B', false], [null, true]]);
    assert.deepEqual(await run(rollup), [['A', 0n], ['B', 0n], [null, 1n]]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie SQL: CASE skips UNKNOWN comparisons of nullable aggregates (#60)', async () => {
  const matched = 'CASE WHEN MIN(d1) = MIN(d2) THEN SUM(qty) END';
  const fallback = 'CASE WHEN MIN(d1) = MIN(d2) THEN SUM(qty) ELSE -1 END';
  const model = ossieToModel({
    version: OSSIE.version, name: 'dates',
    datasets: [{
      name: 'events', source: 'events', primary_key: ['id'],
      fields: [['id', 'Integer'], ['d1', 'Date'], ['d2', 'Date'], ['qty', 'Integer']]
        .map(([name, datatype]) => ({ name, datatype, expression: { sql: name } })),
      metrics: [{ name: 'matched', expression: { sql: matched } }, { name: 'fallback', expression: { sql: fallback } }],
    }],
  }, { onSkip: s => { throw new Error(s.why); } });
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE events(id BIGINT, d1 DATE, d2 DATE, qty BIGINT);
      INSERT INTO events VALUES (1, NULL, NULL, 5), (2, NULL, DATE '1899-12-30', 5),
        (3, DATE '1899-12-30', NULL, 5), (4, DATE '2026-01-01', DATE '2026-01-01', 5),
        (5, DATE '2026-01-02', DATE '2026-01-01', 5)`);
    const { sql } = createCompiler(model).planSql(`EVALUATE SUMMARIZECOLUMNS(
      events[id], "a", [matched], "b", [fallback]) ORDER BY events[id]`);
    const expected = await con.runAndReadAll(`SELECT id, ${matched}, ${fallback} FROM events GROUP BY id ORDER BY id`);
    assert.deepEqual((await con.runAndReadAll(sql)).getRowsJS(), expected.getRowsJS());
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie main (#868, #848, #816, #753): opaque OSSIE_SQL_2026 in nonportable_dialects, ISO DAYOFWEEK, boundary DATEDIFF, DATE_TRUNC week', async () => {
  const skipped = [];
  const doc = {
    version: OSSIE.version,
    name: 'dates',
    datasets: [{
      name: 'events',
      source: 'events',
      primary_key: ['id'],
      fields: [
        { name: 'id', datatype: 'Integer', expression: { sql: 'id' } },
        { name: 'd1', datatype: 'Date', expression: { sql: 'd1' } },
        { name: 'd2', datatype: 'Date', expression: { sql: 'd2' } },
        { name: 'dow_ex', datatype: 'Integer', expression: { sql: 'EXTRACT(DAYOFWEEK FROM d1)' } },
        { name: 'dow_dp', datatype: 'Integer', expression: { sql: "DATE_PART('dayofweek', d1)" } },
        { name: 'wk_trunc', datatype: 'Date', expression: { sql: "DATE_TRUNC('week', d1)" } },
        { name: 'wk_diff', datatype: 'Integer', expression: { sql: 'DATEDIFF(week, d1, d2)' } },
        { name: 'mo_diff', datatype: 'Integer', expression: { sql: 'DATEDIFF(month, d1, d2)' } },
        { name: 'ts_ntz', datatype: 'DateTime', expression: { sql: 'CAST(d1 AS TIMESTAMP_NTZ)' } },
      ],
      metrics: [
        { name: 'n', expression: { sql: 'COUNT(*)' } },
        // #868: OSSIE_SQL_2026 inside nonportable_dialects is opaque (not portable sql).
        { name: 'opaque_only', expression: { nonportable_dialects: [{ dialect: 'OSSIE_SQL_2026', expression: 'COUNT(*)' }] } },
      ],
    }],
  };
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped.map(s => s.name), ['opaque_only']);
  const c = createCompiler(tmslToModel(bim));
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE events (id INT, d1 DATE, d2 DATE);
      INSERT INTO events VALUES
        (1, DATE '1981-01-05', DATE '1981-01-11'),
        (2, DATE '2026-01-03', DATE '2026-01-04'),
        (3, DATE '2026-01-04', DATE '2026-01-05'),
        (4, DATE '2015-12-31', DATE '2016-01-01'),
        (5, DATE '2016-01-01', DATE '2015-12-31'),
        (6, NULL, DATE '2026-01-05');`);
    const { sql } = c.compile(`EVALUATE SUMMARIZECOLUMNS(events[id], events[dow_ex], events[dow_dp], events[wk_trunc], events[wk_diff], events[mo_diff], "n", [n]) ORDER BY events[id]`);
    const rows = (await con.runAndReadAll(sql)).getRowsJS();
    // 1: Mon 1981-01-05 -> ISO dow=1, trunc=1981-01-05, Mon..Sun wk_diff=0
    assert.deepEqual([Number(rows[0][0]), Number(rows[0][1]), Number(rows[0][2]), Number(rows[0][4])], [1, 1, 1, 0]);
    // 2: Sat 2026-01-03 -> Sun 2026-01-04: ISO dow=6, Monday-week diff=0
    assert.deepEqual([Number(rows[1][0]), Number(rows[1][1]), Number(rows[1][4])], [2, 6, 0]);
    // 3: Sun 2026-01-04 -> Mon 2026-01-05: ISO dow=7, Monday-week diff=1
    assert.deepEqual([Number(rows[2][0]), Number(rows[2][1]), Number(rows[2][4])], [3, 7, 1]);
    // 4 & 5: boundary-crossing DATEDIFF(month) forward (+1) and backward (-1)
    assert.equal(Number(rows[3][5]), 1);
    assert.equal(Number(rows[4][5]), -1);
    // 6: NULL date yields NULL
    assert.equal(rows[5][1], null);
    assert.equal(rows[5][4], null);
    // Layer 2 SQL front end: EXTRACT(DAYOFWEEK), DATE_PART('dayofweek'), DATE_TRUNC('week'), DATEDIFF(week)
    const { sql: l2 } = c.compileStatement(`SELECT EXTRACT(DAYOFWEEK FROM d1) AS dow, DATE_PART('dayofweek', d1) AS dp, DATEDIFF(week, d1, d2) AS wdiff, AGG(events.n) AS n FROM dates.events WHERE d1 IS NOT NULL AND DATE_TRUNC('week', d1) = d1 GROUP BY 1, 2, 3`, 'dates');
    const l2Rows = (await con.runAndReadAll(l2)).getRowsJS();
    assert.equal(l2Rows.length, 1);
    assert.deepEqual([Number(l2Rows[0][0]), Number(l2Rows[0][1]), Number(l2Rows[0][2]), Number(l2Rows[0][3])], [1, 1, 0, 1]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie Layer 3 (#990): a filter is a boolean expression', () => {
  const doc = { version: OSSIE.version, name: 'shop', datasets: [{ name: 'orders', source: 'orders', fields: [
    { name: 'id', datatype: 'String', expression: { sql: 'id' } }, { name: 'amount', datatype: 'Integer', expression: { sql: 'amount' } },
    { name: 'is_urgent', datatype: 'Boolean', expression: { sql: 'is_urgent' } }, { name: 'flag', expression: { sql: 'is_urgent' } },
  ], metrics: [{ name: 'total', expression: { sql: 'SUM(amount)' } }] }] };
  const code = f => { try { wideToSql(doc, { metrics: ['orders.total'], filters: [f] }); return null; } catch (e) { return e.wide; } };
  for (const f of ['orders.is_urgent', 'NOT orders.is_urgent', 'COALESCE(orders.is_urgent, FALSE)', 'NULLIF(orders.is_urgent, orders.amount)', 'orders.amount > 1 AND orders.is_urgent',
    'CASE WHEN orders.amount > 100 THEN orders.is_urgent ELSE FALSE END', "STARTS_WITH(orders.id, 'O')", 'IF(orders.amount > 1, TRUE, FALSE)', 'NVL2(orders.id, TRUE, FALSE)', 'ISNULL(orders.id)']) assert.equal(code(f), null, f);
  for (const f of ['orders.amount', 'orders.flag', 'orders.amount - 100', 'COALESCE(orders.amount, 0)', 'NULLIF(orders.amount, 0)', 'SUM(orders.amount)',
    'CASE WHEN orders.amount > 100 THEN 1 ELSE 0 END', 'orders.is_urgent AND orders.amount']) assert.equal(code(f), 'E_INVALID_QUERY', f);
  assert.equal(code('orders.missing'), 'E_NAME_NOT_FOUND');
  assert.equal(code('orders.total'), 'E_AGGREGATE_IN_WHERE');
});
test('Ossie Layer 3 (#881): equal output column names allowed in single-branch and multi-branch queries', async () => {
  const doc = {
    version: OSSIE.version,
    name: 'shop',
    datasets: [
      { name: 'customers', source: 'customers', primary_key: ['customer_id'], fields: [
        { name: 'customer_id', datatype: 'String', expression: { sql: 'customer_id' } },
        { name: 'region', datatype: 'String', expression: { sql: 'region' } },
      ] },
      { name: 'orders', source: 'orders', primary_key: ['order_id'], fields: [
        { name: 'order_id', datatype: 'String', expression: { sql: 'order_id' } },
        { name: 'customer_id', datatype: 'String', expression: { sql: 'customer_id' } },
        { name: 'amount', datatype: 'Integer', expression: { sql: 'amount' } },
      ], metrics: [{ name: 'total_revenue', expression: { sql: 'SUM(amount)' } }] },
      { name: 'returns', source: 'returns', primary_key: ['return_id'], fields: [
        { name: 'return_id', datatype: 'String', expression: { sql: 'return_id' } },
        { name: 'customer_id', datatype: 'String', expression: { sql: 'customer_id' } },
        { name: 'amount', datatype: 'Integer', expression: { sql: 'amount' } },
      ], metrics: [{ name: 'total_returns', expression: { sql: 'SUM(amount)' } }] },
    ],
    relationships: [
      { name: 'o_c', from: 'orders', to: 'customers', from_columns: ['customer_id'], to_columns: ['customer_id'] },
      { name: 'r_c', from: 'returns', to: 'customers', from_columns: ['customer_id'], to_columns: ['customer_id'] },
    ],
  };
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE customers (customer_id VARCHAR, region VARCHAR);
      INSERT INTO customers VALUES ('C1', 'EAST'), ('C2', 'WEST');
      CREATE TABLE orders (order_id VARCHAR, customer_id VARCHAR, amount INT);
      INSERT INTO orders VALUES ('O1', 'C1', 300), ('O2', 'C2', 50);
      CREATE TABLE returns (return_id VARCHAR, customer_id VARCHAR, amount INT);
      INSERT INTO returns VALUES ('R1', 'C1', 25);`);
    // Single-branch duplicate output names (a25)
    const q1 = compileWide(doc, {
      dimensions: ['customers.customer_id', 'orders.customer_id'],
      metrics: [{ metric: 'orders.total_revenue', alias: 'customer_id' }],
    });
    const r1 = await con.runAndReadAll(q1.sql);
    assert.deepEqual(r1.columnNames(), ['customer_id', 'customer_id', 'customer_id']);
    assert.deepEqual(r1.getRowsJS().map(r => [r[0], r[1], Number(r[2])]).sort(), [['C1', 'C1', 300], ['C2', 'C2', 50]]);
    // Multi-branch duplicate metric names (a26)
    const q2 = compileWide(doc, {
      dimensions: ['customers.region'],
      metrics: ['returns.total_returns', { metric: 'orders.total_revenue', alias: 'total_returns' }],
    });
    const r2 = await con.runAndReadAll(q2.sql);
    assert.deepEqual(r2.columnNames(), ['region', 'total_returns', 'total_returns']);
    assert.deepEqual(r2.getRowsJS().map(r => [r[0], r[1] == null ? null : Number(r[1]), Number(r[2])]).sort(), [['EAST', 25, 300], ['WEST', null, 50]]);
    // JSON result binding (#778): names columns by model-spelled reference, rejects collisions after Section 8
    const qj = compileWide(doc, {
      dimensions: ['customers.region'],
      metrics: ['orders.total_revenue', 'returns.total_returns'],
    }, { binding: 'json' });
    assert.deepEqual(qj.columns, [
      { name: 'customers.region', expression: 'customers.region', sql_name: 'region' },
      { name: 'orders.total_revenue', expression: 'orders.total_revenue', sql_name: 'total_revenue' },
      { name: 'returns.total_returns', expression: 'returns.total_returns', sql_name: 'total_returns' },
    ]);
    assert.throws(() => compileWide(doc, {
      dimensions: ['customers.region'],
      metrics: ['orders.total_revenue', 'ORDERS.Total_Revenue'],
    }, { binding: 'json' }), e => e.wide === 'E_NAME_COLLISION');
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie main (#704, #933): structured table sources and SQL:2023 T054 GREATEST/LEAST NULL propagation', async () => {
  const doc = {
    version: OSSIE.version,
    name: 't054',
    datasets: [{
      name: 'emp',
      source: { kind: 'table', identifier: ['lake', 'hr', 'emp.v1'] },
      primary_key: ['id'],
      fields: [
        { name: 'id', datatype: 'Integer', expression: { sql: 'id' } },
        { name: 'sal', datatype: 'Integer', expression: { sql: 'sal' } },
        { name: 'comm', datatype: 'Integer', expression: { sql: 'comm' } },
        { name: 'g', datatype: 'Integer', expression: { sql: 'GREATEST(sal, comm)' } },
        { name: 'l', datatype: 'Integer', expression: { sql: 'LEAST(sal, comm, 500)' } },
      ],
      metrics: [{ name: 'sum_g', expression: { sql: 'SUM(GREATEST(sal, comm))' } }],
    }],
  };
  const bim = ossieToTmsl(doc);
  assert.deepEqual(bim.model.tables[0].partitions[0].source, { type: 'entity', entityName: 'emp.v1', schemaName: 'lake.hr' });
  assert.deepEqual(ossieSources({ ...doc, datasets: [{ name: 'emp', source: { kind: 'table', identifier: ['lake', 'hr', 'emp.v1'] } }] }),
    [{ dataset: 'emp', source: { kind: 'table', identifier: ['lake', 'hr', 'emp.v1'] }, catalog: 'lake', schema: 'hr', entity: 'emp.v1' }]);
  assert.throws(() => ossieToTmsl({ ...doc, datasets: [{ name: 'bad', source: { kind: 'file', locations: ['a'] } }] }), e => e.code === 'INPUT' && /unsupported source kind 'file'/.test(e.message));

  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE SCHEMA lake; CREATE TABLE "emp" (id INT, sal INT, comm INT); INSERT INTO "emp" VALUES (1, 1000, 200), (2, 800, NULL), (3, NULL, 300);`);
    const c = createCompiler(tmslToModel({ ...bim, model: { ...bim.model, tables: [{ ...bim.model.tables[0], partitions: [{ name: 'emp', source: { type: 'entity', entityName: 'emp' } }] }] } }));
    const { sql } = c.compile('EVALUATE SUMMARIZECOLUMNS(emp[id], emp[g], emp[l], "s", [sum_g], "k", SUM(emp[id])) ORDER BY emp[id]');
    const rows = (await con.runAndReadAll(sql)).getRowsJS();
    // Row 1: GREATEST(1000,200)=1000, LEAST(1000,200,500)=200; Rows 2 & 3: NULL propagates!
    assert.deepEqual(rows.map(r => r.map(v => v == null ? null : Number(v))), [
      [1, 1000, 200, 1000, 1],
      [2, null, null, null, 2],
      [3, null, null, null, 3],
    ]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

// Issue #47 (djouallah/dax-sql-duckdb#19): OSSIE_SQL_2026 SUBSTRING() calculated fields and
// unparseable SQL expressions in dialectSourceOf.
test('issue #47: OSSIE_SQL_2026 SUBSTRING/SUBSTR forms (3-arg, 2-arg, FROM/FOR) preserve NULL and run on DuckDB', async () => {
  const doc = parse(`
version: 0.2.0.dev0
name: model
description: Contoso semantic model
datasets:
  - name: model
    source: "CityTarget"
    primary_key: ["City"]
    unique_keys:
      - ["City"]
    description: City Targets
    fields:
      - name: City
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: "City"
        datatype: String
      - name: Target
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: "Target"
        datatype: String
      - name: City_1
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: substring("City", 1, 1)
        datatype: String
      - name: City_from_for
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: substring("City" from 1 for 1)
        datatype: String
      - name: City_tail
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: substring("City", 2)
        datatype: String
      - name: City_from
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: substring("City" from 2)
        datatype: String
      - name: City_substr
        expression:
          dialects:
            - dialect: OSSIE_SQL_2026
              expression: substr("City", 2, 2)
        datatype: String
`);
  const skipped = [];
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped, []);
  const cols = new Map(bim.model.tables[0].columns.map(c => [c.name, c]));
  for (const name of ['City_1', 'City_from_for', 'City_tail', 'City_from', 'City_substr']) {
    assert.equal(cols.get(name)?.type, 'calculated', name);
    assert.equal(cols.get(name)?.sourceColumn, undefined, name);
  }
  assert.equal(cols.get('City_1').expression, "IF(ISBLANK('model'[City]), BLANK(), MID('model'[City], 1, 1))");
  assert.equal(cols.get('City_from_for').expression, cols.get('City_1').expression);

  // Round-trip preserves the authored expressions.
  const back = tmslToOssie(bim, doc.name);
  assert.equal(back.datasets[0].fields.find(f => f.name === 'City_1').expression.nonportable_dialects[0].expression, 'substring("City", 1, 1)');

  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE "CityTarget" ("City" VARCHAR, "Target" VARCHAR);
      INSERT INTO "CityTarget" VALUES ('Paris', '100'), ('Lyon', '200'), ('', '0'), (NULL, '50');`);
    const c = createCompiler(tmslToModel(bim));
    // Exact query from djouallah/dax-sql-duckdb#19
    const { sql: grpSql } = c.compileStatement('select "City_1" from model group by all order by "City_1" nulls last', 'model');
    const grpRows = (await con.runAndReadAll(grpSql)).getRowsJS();
    assert.deepEqual(grpRows, [[''], ['L'], ['P'], [null]]);

    const { sql } = c.compile(`EVALUATE SELECTCOLUMNS('model', "city", 'model'[City], "c1", 'model'[City_1], "cff", 'model'[City_from_for], "tail", 'model'[City_tail], "cf", 'model'[City_from], "sub", 'model'[City_substr])`);
    const rows = (await con.runAndReadAll(sql)).getRowsJS().sort((a, b) => String(a[0] ?? '\uffff').localeCompare(String(b[0] ?? '\uffff')));
    assert.deepEqual(rows, [
      ['', '', '', '', '', ''],
      ['Lyon', 'L', 'L', 'yon', 'yon', 'yo'],
      ['Paris', 'P', 'P', 'aris', 'aris', 'ar'],
      [null, null, null, null, null, null],
    ]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('OSSIE_SQL_2026 scalar functions, casts, predicates and NULL semantics in calculated fields on DuckDB', async () => {
  const doc = {
    version: OSSIE.version,
    name: 'scalars',
    datasets: [{
      name: 't',
      source: 't',
      primary_key: ['id'],
      fields: [
        { name: 'id', datatype: 'Integer', expression: { sql: 'id' } },
        { name: 's', datatype: 'String', expression: { sql: 's' } },
        { name: 'x', datatype: 'Float', expression: { sql: 'x' } },
        { name: 'n', datatype: 'Integer', expression: { sql: 'n' } },
        { name: 'd', datatype: 'Date', expression: { sql: 'd' } },
        // Strings
        { name: 'f_upper', datatype: 'String', expression: { sql: 'UPPER(s) -- upper' } },
        { name: 'f_lower', datatype: 'String', expression: { sql: 'LOWER(s)' } },
        { name: 'f_len', datatype: 'Integer', expression: { sql: 'LENGTH(s)' } },
        { name: 'f_trim', datatype: 'String', expression: { sql: 'TRIM(s)' } },
        { name: 'f_trim_both', datatype: 'String', expression: { sql: 'TRIM(BOTH FROM s)' } },
        { name: 'f_left', datatype: 'String', expression: { sql: 'LEFT(s, 3)' } },
        { name: 'f_right', datatype: 'String', expression: { sql: 'RIGHT(s, 3)' } },
        { name: 'f_replace', datatype: 'String', expression: { sql: "REPLACE(s, 'a', 'X')" } },
        { name: 'f_concat', datatype: 'String', expression: { sql: "CONCAT('[', s, ']')" } },
        { name: 'f_pipe', datatype: 'String', expression: { sql: "s || '!'" } },
        { name: 'f_pos', datatype: 'Integer', expression: { sql: "POSITION('ar' IN s)" } },
        { name: 'f_cidx', datatype: 'Integer', expression: { sql: "CHARINDEX('ar', s)" } },
        { name: 'f_contains', datatype: 'Boolean', expression: { sql: "CONTAINS(s, 'Pa')" } },
        { name: 'f_starts', datatype: 'Boolean', expression: { sql: "STARTSWITH(TRIM(s), 'Pa')" } },
        { name: 'f_ends', datatype: 'Boolean', expression: { sql: "ENDSWITH(TRIM(s), 'is')" } },
        { name: 'f_like', datatype: 'Boolean', expression: { sql: "TRIM(s) LIKE 'Pa%'" } },
        { name: 'f_ilike', datatype: 'Boolean', expression: { sql: "TRIM(s) ILIKE 'pa%'" } },
        // Conditionals & nulls
        { name: 'f_coal', datatype: 'String', expression: { sql: "COALESCE(s, 'none')" } },
        { name: 'f_ifnull', datatype: 'String', expression: { sql: "IFNULL(s, 'none')" } },
        { name: 'f_nvl', datatype: 'String', expression: { sql: "NVL(s, 'none')" } },
        { name: 'f_nvl2', datatype: 'String', expression: { sql: "NVL2(s, 'yes', 'no')" } },
        { name: 'f_zifn', datatype: 'Integer', expression: { sql: 'ZEROIFNULL(n)' } },
        { name: 'f_nifz', datatype: 'Integer', expression: { sql: 'NULLIFZERO(n)' } },
        { name: 'f_nullif', datatype: 'String', expression: { sql: "NULLIF(TRIM(s), 'Lyon')" } },
        { name: 'f_iff', datatype: 'String', expression: { sql: "IFF(n > 0, 'pos', 'nonpos')" } },
        { name: 'f_scase', datatype: 'String', expression: { sql: "CASE TRIM(s) WHEN 'Paris' THEN 'FR-P' WHEN 'Lyon' THEN 'FR-L' ELSE 'OTHER' END" } },
        // Math
        { name: 'f_abs', datatype: 'Float', expression: { sql: 'ABS(x)' } },
        { name: 'f_floor', datatype: 'Integer', expression: { sql: 'FLOOR(x)' } },
        { name: 'f_ceil', datatype: 'Integer', expression: { sql: 'CEIL(x)' } },
        { name: 'f_trunc', datatype: 'Float', expression: { sql: 'TRUNC(x, 1)' } },
        { name: 'f_mod', datatype: 'Integer', expression: { sql: 'MOD(n, 3)' } },
        { name: 'f_pct', datatype: 'Integer', expression: { sql: 'n % 3' } },
        { name: 'f_sign', datatype: 'Integer', expression: { sql: 'SIGN(n)' } },
        { name: 'f_pow', datatype: 'Float', expression: { sql: 'POWER(ABS(n), 2)' } },
        { name: 'f_sqrt', datatype: 'Float', expression: { sql: 'SQRT(ABS(n))' } },
        { name: 'f_exp', datatype: 'Float', expression: { sql: 'ROUND(EXP(0), 2) /* inline */' } },
        { name: 'f_log', datatype: 'Float', expression: { sql: 'ROUND(LOG(2, 8) + LOG10(100) + LN(EXP(1)), 4)' } },
        // Dates, casts, predicates
        { name: 'f_dadd_d', datatype: 'Date', expression: { sql: 'DATEADD(day, 7, d)' } },
        { name: 'f_dadd_m', datatype: 'Date', expression: { sql: 'DATEADD(month, 1, d)' } },
        { name: 'f_todate', datatype: 'Date', expression: { sql: "TO_DATE('2024-03-15')" } },
        { name: 'f_cast_v', datatype: 'String', expression: { sql: 'CAST(n AS VARCHAR(10))' } },
        { name: 'f_try_i', datatype: 'Integer', expression: { sql: 'TRY_CAST(TRIM(s) AS INTEGER)' } },
        { name: 'f_bet', datatype: 'Boolean', expression: { sql: 'n BETWEEN -7 AND 0' } },
        { name: 'f_in', datatype: 'Boolean', expression: { sql: "TRIM(s) IN ('Paris', 'Lyon')" } },
        { name: 'f_nin', datatype: 'Boolean', expression: { sql: "TRIM(s) NOT IN ('Paris')" } },
        { name: 'f_isd', datatype: 'Boolean', expression: { sql: "s IS DISTINCT FROM NULL" } },
        { name: 'f_isnd', datatype: 'Boolean', expression: { sql: "s IS NOT DISTINCT FROM NULL" } },
        { name: 'f_not', datatype: 'Boolean', expression: { sql: 'NOT n = 0' } },
        { name: 'f_curd', datatype: 'Date', expression: { sql: 'CURRENT_DATE' } },
        { name: 'f_curts', datatype: 'DateTime', expression: { sql: 'CURRENT_TIMESTAMP()' } },
        { name: 'f_time', datatype: 'Time', expression: { sql: "TIME '10:30:00'" } },
      ],
      metrics: [
        { name: 'cnt_pos', expression: { sql: 'COUNT(*) FILTER (WHERE n > 0)' } },
      ],
    }],
  };
  const skipped = [];
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped, []);

  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE t (id INT, s VARCHAR, x DOUBLE, n INT, d DATE);
      INSERT INTO t VALUES
        (1, ' Paris ', -2.78, -7, DATE '2024-01-31'),
        (2, 'Lyon', 2.34, 0, DATE '2024-06-15'),
        (3, '42', 4.0, 9, DATE '2024-03-01'),
        (4, NULL, NULL, NULL, NULL);`);
    const c = createCompiler(tmslToModel(bim));
    const q1 = c.compile(`EVALUATE SELECTCOLUMNS('t',
      "id", 't'[id], "u", 't'[f_upper], "lo", 't'[f_lower], "ln", 't'[f_len], "tr", 't'[f_trim], "tb", 't'[f_trim_both],
      "lf", 't'[f_left], "rt", 't'[f_right], "rp", 't'[f_replace], "cc", 't'[f_concat], "pp", 't'[f_pipe],
      "ps", 't'[f_pos], "ci", 't'[f_cidx], "cn", 't'[f_contains], "sw", 't'[f_starts], "ew", 't'[f_ends],
      "lk", 't'[f_like], "il", 't'[f_ilike]) ORDER BY [id]`);
    const r1 = (await con.runAndReadAll(q1.sql)).getRowsJS();
    assert.deepEqual(r1[0].map(v => typeof v === 'bigint' ? Number(v) : v),
      [1, ' PARIS ', ' paris ', 7, 'Paris', 'Paris', ' Pa', 'is ', ' PXris ', '[ Paris ]', ' Paris !', 3, 3, true, true, true, true, true]);
    assert.deepEqual(r1[1].map(v => typeof v === 'bigint' ? Number(v) : v),
      [2, 'LYON', 'lyon', 4, 'Lyon', 'Lyon', 'Lyo', 'yon', 'Lyon', '[Lyon]', 'Lyon!', 0, 0, false, false, false, false, false]);
    // NULL row: strict string functions yield NULL; CONCAT skips NULL
    assert.deepEqual(r1[3].map(v => typeof v === 'bigint' ? Number(v) : v),
      [4, null, null, null, null, null, null, null, null, '[]', null, null, null, null, null, null, null, null]);

    const q2 = c.compile(`EVALUATE SELECTCOLUMNS('t',
      "id", 't'[id], "co", 't'[f_coal], "in", 't'[f_ifnull], "nv", 't'[f_nvl], "n2", 't'[f_nvl2],
      "zf", 't'[f_zifn], "nz", 't'[f_nifz], "nf", 't'[f_nullif], "if", 't'[f_iff], "sc", 't'[f_scase]) ORDER BY [id]`);
    const r2 = (await con.runAndReadAll(q2.sql)).getRowsJS().map(r => r.map(v => typeof v === 'bigint' ? Number(v) : v));
    assert.deepEqual(r2, [
      [1, ' Paris ', ' Paris ', ' Paris ', 'yes', -7, -7, 'Paris', 'nonpos', 'FR-P'],
      [2, 'Lyon', 'Lyon', 'Lyon', 'yes', 0, null, null, 'nonpos', 'FR-L'],
      [3, '42', '42', '42', 'yes', 9, 9, '42', 'pos', 'OTHER'],
      [4, 'none', 'none', 'none', 'no', 0, null, null, 'nonpos', 'OTHER'],
    ]);

    const q3 = c.compile(`EVALUATE SELECTCOLUMNS('t',
      "id", 't'[id], "ab", 't'[f_abs], "fl", 't'[f_floor], "ce", 't'[f_ceil], "tr", 't'[f_trunc],
      "md", 't'[f_mod], "pc", 't'[f_pct], "sg", 't'[f_sign], "pw", 't'[f_pow], "sq", 't'[f_sqrt],
      "ex", 't'[f_exp], "lg", 't'[f_log]) ORDER BY [id]`);
    const r3 = (await con.runAndReadAll(q3.sql)).getRowsJS().map(r => r.map(v => typeof v === 'bigint' ? Number(v) : v));
    assert.deepEqual(r3[0], [1, 2.78, -3, -2, -2.7, -1, -1, -1, 49, Math.sqrt(7), 1, 6]);
    assert.deepEqual(r3[1], [2, 2.34, 2, 3, 2.3, 0, 0, 0, 0, 0, 1, 6]);
    assert.deepEqual(r3[2], [3, 4, 4, 4, 4, 0, 0, 1, 81, 3, 1, 6]);
    assert.deepEqual(r3[3], [4, null, null, null, null, null, null, null, null, null, 1, 6]);

    const q4 = c.compile(`EVALUATE SELECTCOLUMNS('t',
      "id", 't'[id], "dd", 't'[f_dadd_d], "dm", 't'[f_dadd_m], "td", 't'[f_todate],
      "cv", 't'[f_cast_v], "ti", 't'[f_try_i], "bt", 't'[f_bet], "in", 't'[f_in],
      "ni", 't'[f_nin], "isd", 't'[f_isd], "isnd", 't'[f_isnd], "nt", 't'[f_not]) ORDER BY [id]`);
    const iso = v => (v == null ? null : typeof v === 'bigint' ? Number(v) : v instanceof Date ? v.toISOString().slice(0, 10)
      : typeof v === 'object' && 'days' in v ? new Date(v.days * 86400000).toISOString().slice(0, 10)
      : typeof v === 'object' && 'micros' in v ? new Date(Number(v.micros) / 1000).toISOString().slice(0, 10) : v);
    const r4 = (await con.runAndReadAll(q4.sql)).getRowsJS().map(r => r.map(iso));
    assert.deepEqual(r4[0], [1, '2024-02-07', '2024-02-29', '2024-03-15', '-7', null, true, true, false, true, false, true]);
    assert.deepEqual(r4[1], [2, '2024-06-22', '2024-07-15', '2024-03-15', '0', null, true, true, true, true, false, false]);
    assert.deepEqual(r4[2], [3, '2024-03-08', '2024-04-01', '2024-03-15', '9', 42, false, false, true, true, false, true]);
    assert.deepEqual(r4[3], [4, null, null, '2024-03-15', null, null, null, null, null, false, true, false]);

    // CURRENT_DATE, CURRENT_TIMESTAMP, TIME literal, and COUNT(*) FILTER (WHERE ...) compile and execute
    const q5 = c.compile(`EVALUATE ROW("d", MAX('t'[f_curd]), "ts", MAX('t'[f_curts]), "tm", MAX('t'[f_time]), "cp", [cnt_pos])`);
    const r5 = (await con.runAndReadAll(q5.sql)).getRowsJS();
    assert.equal(r5.length, 1);
    assert.equal(Number(r5[0][3]), 1);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('dialectSourceOf never misclassifies unparseable SQL expressions or missing SQL as source columns', () => {
  // Single identifiers (bare or quoted)
  assert.equal(dialectSourceOf('City'), 'City');
  assert.equal(dialectSourceOf('"City"'), 'City');
  assert.equal(dialectSourceOf('"Order Date"'), 'Order Date');
  assert.equal(sourceColumnOf('"Order Date"'), 'Order Date');
  // Legacy unquoted column names with spaces from earlier drafts
  assert.equal(dialectSourceOf('Order Date'), 'Order Date');
  assert.equal(dialectSourceOf('Unit Price'), 'Unit Price');
  assert.equal(dialectSourceOf('Item #1'), 'Item #1');
  assert.equal(sourceColumnOf('Order Date'), null);
  // Parsed and unparseable SQL expressions must NEVER become literal sourceColumn names
  for (const expr of [
    'substring("City", 1, 1)',
    'substring("City" from 1 for 1)',
    'OVERLAY("City" PLACING \'X\' FROM 1 FOR 1)',
    'TRIM(LEADING \' \' FROM "City")',
    'foo("City" bar 1 baz 2)',
    'City::VARCHAR',
    'SELECT City FROM t',
    'CASE WHEN City = 1',
    'INTERVAL 1 DAY',
    '1 +',
    '   ',
    null,
    undefined,
  ]) {
    assert.equal(dialectSourceOf(expr), null, String(expr));
    assert.equal(sourceColumnOf(expr), null, String(expr));
  }

  // End-to-end: unparseable OSSIE_SQL_2026 and vendor-only fields are skipped via onSkip, not registered as physical columns.
  const skipped = [];
  const doc = {
    version: '0.2.0.dev0',
    name: 'm',
    datasets: [{
      name: 't',
      source: 't',
      fields: [
        { name: 'City', datatype: 'String', expression: { dialects: [{ dialect: 'OSSIE_SQL_2026', expression: 'City' }] } },
        { name: 'BadExpr', datatype: 'String', expression: { dialects: [{ dialect: 'OSSIE_SQL_2026', expression: "OVERLAY(\"City\" PLACING 'X' FROM 1 FOR 1)" }] } },
        { name: 'VendorOnly', datatype: 'String', expression: { dialects: [{ dialect: 'SNOWFLAKE', expression: 'INITCAP(City)' }] } },
      ],
    }],
  };
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(bim.model.tables[0].columns.map(c => c.name), ['City']);
  assert.deepEqual(skipped.map(s => [s.kind, s.name]), [['field', 'BadExpr'], ['field', 'VendorOnly']]);
});

test('Ossie main (#1023): reserved METRIC() calls are rejected in OSSIE_SQL_2026 and Layer 3', () => {
  const skipped = [];
  const doc = {
    version: OSSIE.version,
    name: 'm',
    datasets: [{
      name: 'sales',
      source: 'sales',
      primary_key: ['id'],
      fields: [
        { name: 'id', datatype: 'Integer', expression: { sql: 'id' } },
        { name: 'amount', datatype: 'Integer', expression: { sql: 'amount' } },
      ],
      metrics: [
        { name: 'ok', expression: { sql: 'SUM(amount)' } },
        { name: 'bad', expression: { sql: 'METRIC(SUM(amount))' } },
      ],
    }],
    metrics: [
      { name: 'bad_model', expression: { sql: 'METRIC(SUM(sales.amount))' } },
    ],
  };
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(bim.model.tables[0].measures.map(m => m.name), ['ok']);
  assert.deepEqual(skipped.map(s => s.name), ['bad', 'bad_model']);
  assert.ok(skipped.every(s => /METRIC\(\) is reserved/.test(s.why)));
  assert.throws(() => compileWide(doc, { dimensions: ['sales.id'], metrics: ['sales.ok'], filters: ['METRIC(sales.amount) > 0'] }),
    e => e.wide === 'E_INVALID_QUERY');
  assert.throws(() => compileWide(doc, { metrics: ['bad_model'] }),
    e => e.wide === 'E_INVALID_QUERY');
});

test('OSSIE_SQL_2026 complete function coverage: stats/percentiles/approx/distinct/FILTER, windows, regex/trim/split/LIKE, trig, date/time on DuckDB & all 4 dialects', async () => {
  const doc = {
    version: OSSIE.version,
    name: 'full_ossie',
    datasets: [{
      name: 't',
      source: 't',
      primary_key: ['id'],
      fields: [
        { name: 'id', datatype: 'Integer', expression: { sql: 'id' } },
        { name: 'grp', datatype: 'String', expression: { sql: 'grp' } },
        { name: 's', datatype: 'String', expression: { sql: 's' } },
        { name: 'x', datatype: 'Float', expression: { sql: 'x' } },
        { name: 'y', datatype: 'Float', expression: { sql: 'y' } },
        { name: 'ts', datatype: 'DateTime', expression: { sql: 'ts' } },
        { name: 'dstr', datatype: 'String', expression: { sql: 'dstr' } },
        // Strings: LTRIM, RTRIM, TRIM (preserving internal spaces + LEADING/TRAILING/chars), SPLIT_PART, REGEXP_*, general LIKE/ILIKE
        { name: 'f_trim', datatype: 'String', expression: { sql: 'TRIM(s)' } },
        { name: 'f_ltrim', datatype: 'String', expression: { sql: 'LTRIM(s)' } },
        { name: 'f_rtrim', datatype: 'String', expression: { sql: 'RTRIM(s)' } },
        { name: 'f_trim_c', datatype: 'String', expression: { sql: "TRIM(BOTH 'x' FROM TRIM(s))" } },
        { name: 'f_trim_l', datatype: 'String', expression: { sql: "TRIM(LEADING 'x' FROM TRIM(s))" } },
        { name: 'f_trim_r', datatype: 'String', expression: { sql: "TRIM(TRAILING 'x' FROM TRIM(s))" } },
        { name: 'f_split', datatype: 'String', expression: { sql: "SPLIT_PART(TRIM(s), ',', 2)" } },
        { name: 'f_split_oob', datatype: 'String', expression: { sql: "SPLIT_PART(TRIM(s), ',', 9)" } },
        { name: 'f_rlike', datatype: 'Boolean', expression: { sql: "REGEXP_LIKE(s, '[0-9]+')" } },
        { name: 'f_rext', datatype: 'String', expression: { sql: "REGEXP_EXTRACT(s, '[0-9]+')" } },
        { name: 'f_rrep', datatype: 'String', expression: { sql: "REGEXP_REPLACE(TRIM(s), '[0-9]+', '#')" } },
        { name: 'f_rcnt', datatype: 'Integer', expression: { sql: "REGEXP_COUNT(s, '[0-9]+')" } },
        { name: 'f_like_w', datatype: 'Boolean', expression: { sql: "TRIM(s) LIKE 'a_b%'" } },
        { name: 'f_ilike_w', datatype: 'Boolean', expression: { sql: "TRIM(s) ILIKE 'A_B%'" } },
        // Trig
        { name: 'f_sin', datatype: 'Float', expression: { sql: 'ROUND(SIN(RADIANS(30)), 6)' } },
        { name: 'f_cos', datatype: 'Float', expression: { sql: 'ROUND(COS(RADIANS(60)), 6)' } },
        { name: 'f_tan', datatype: 'Float', expression: { sql: 'ROUND(TAN(RADIANS(45)), 6)' } },
        { name: 'f_asin', datatype: 'Float', expression: { sql: 'ROUND(DEGREES(ASIN(0.5)), 4)' } },
        { name: 'f_acos', datatype: 'Float', expression: { sql: 'ROUND(DEGREES(ACOS(0.5)), 4)' } },
        { name: 'f_atan', datatype: 'Float', expression: { sql: 'ROUND(DEGREES(ATAN(1)), 4)' } },
        { name: 'f_atan2', datatype: 'Float', expression: { sql: 'ROUND(DEGREES(ATAN2(y, x)), 4)' } },
        // Date/time extras
        { name: 'f_wk', datatype: 'Integer', expression: { sql: 'EXTRACT(WEEK FROM ts)' } },
        { name: 'f_ms', datatype: 'Integer', expression: { sql: 'EXTRACT(MILLISECOND FROM ts)' } },
        { name: 'f_th', datatype: 'DateTime', expression: { sql: "DATE_TRUNC('hour', ts)" } },
        { name: 'f_tm', datatype: 'DateTime', expression: { sql: "DATE_TRUNC('minute', ts)" } },
        { name: 'f_ts', datatype: 'DateTime', expression: { sql: "DATE_TRUNC('second', ts)" } },
        { name: 'f_ctime', datatype: 'Time', expression: { sql: 'CURRENT_TIME()' } },
        { name: 'f_cast_t', datatype: 'Time', expression: { sql: "CAST('10:30:45' AS TIME)" } },
        { name: 'f_tchar', datatype: 'String', expression: { sql: "TO_CHAR(ts, 'YYYY-MM-DD HH24:MI:SS')" } },
        { name: 'f_tchar12', datatype: 'String', expression: { sql: "TO_CHAR(ts, 'MON DD, YYYY HH12:MI AM')" } },
        { name: 'f_tdate_f', datatype: 'Date', expression: { sql: "TO_DATE(dstr, 'DD/MM/YYYY')" } },
        { name: 'f_tts_f', datatype: 'DateTime', expression: { sql: "TO_TIMESTAMP('15-JAN-2024 14:30:05', 'DD-MON-YYYY HH24:MI:SS')" } },
        // Windows: NTILE, PERCENT_RANK, CUME_DIST, FIRST_VALUE, LAST_VALUE, NTH_VALUE, 3-arg LAG/LEAD
        { name: 'w_ntile', datatype: 'Integer', expression: { sql: 'NTILE(2) OVER (PARTITION BY grp ORDER BY x ASC, id ASC)' } },
        { name: 'w_prank', datatype: 'Float', expression: { sql: 'PERCENT_RANK() OVER (PARTITION BY grp ORDER BY x ASC)' } },
        { name: 'w_cdist', datatype: 'Float', expression: { sql: 'CUME_DIST() OVER (PARTITION BY grp ORDER BY x ASC)' } },
        { name: 'w_fv', datatype: 'Float', expression: { sql: 'FIRST_VALUE(x) OVER (PARTITION BY grp ORDER BY id ASC)' } },
        { name: 'w_lv', datatype: 'Float', expression: { sql: 'LAST_VALUE(x) OVER (PARTITION BY grp ORDER BY id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)' } },
        { name: 'w_nv', datatype: 'Float', expression: { sql: 'NTH_VALUE(x, 2) OVER (PARTITION BY grp ORDER BY id ASC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)' } },
        { name: 'w_lag3', datatype: 'Float', expression: { sql: 'LAG(x, 1, -99) OVER (PARTITION BY grp ORDER BY id ASC)' } },
        { name: 'w_lead3', datatype: 'Float', expression: { sql: 'LEAD(x, 1, -88) OVER (PARTITION BY grp ORDER BY id ASC)' } },
      ],
      metrics: [
        { name: 'm_sd_s', expression: { sql: 'STDDEV(x)' } },
        { name: 'm_sd_s2', expression: { sql: 'STDDEV_SAMP(x)' } },
        { name: 'm_sd_p', expression: { sql: 'STDDEV_POP(x)' } },
        { name: 'm_var_s', expression: { sql: 'VARIANCE(x)' } },
        { name: 'm_var_s2', expression: { sql: 'VAR_SAMP(x)' } },
        { name: 'm_var_p', expression: { sql: 'VAR_POP(x)' } },
        { name: 'm_med', expression: { sql: 'MEDIAN(x)' } },
        { name: 'm_pcont', expression: { sql: 'PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x)' } },
        { name: 'm_pcont_d', expression: { sql: 'PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY x DESC)' } },
        { name: 'm_pdisc', expression: { sql: 'PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY x)' } },
        { name: 'm_pdisc_d', expression: { sql: 'PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY x DESC)' } },
        { name: 'm_apx_dc', expression: { sql: 'APPROX_COUNT_DISTINCT(x)' } },
        { name: 'm_apx_p', expression: { sql: 'APPROX_PERCENTILE(x, 0.5)' } },
        { name: 'm_sum_d', expression: { sql: 'SUM(DISTINCT x)' } },
        { name: 'm_cnt_df', expression: { sql: 'COUNT(DISTINCT x) FILTER (WHERE x > 10)' } },
        { name: 'm_cnt_case', expression: { sql: 'COUNT(CASE WHEN x >= 20 THEN 1 END)' } },
      ],
    }],
  };
  const skipped = [];
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped, []);

  // Verify every single field and metric compiles cleanly across ALL 4 dialects (including Substrait round-trip).
  const model = tmslToModel(bim);
  const allColsQ = `EVALUATE SELECTCOLUMNS('t', "id", 't'[id],
    "tr", 't'[f_trim], "lt", 't'[f_ltrim], "rt", 't'[f_rtrim], "tc", 't'[f_trim_c], "tl", 't'[f_trim_l], "tr2", 't'[f_trim_r],
    "sp", 't'[f_split], "spo", 't'[f_split_oob], "rl", 't'[f_rlike], "re", 't'[f_rext], "rr", 't'[f_rrep], "rc", 't'[f_rcnt],
    "lw", 't'[f_like_w], "iw", 't'[f_ilike_w],
    "sn", 't'[f_sin], "cs", 't'[f_cos], "tn", 't'[f_tan], "as", 't'[f_asin], "ac", 't'[f_acos], "at", 't'[f_atan], "a2", 't'[f_atan2],
    "wk", 't'[f_wk], "ms", 't'[f_ms], "th", 't'[f_th], "tm", 't'[f_tm], "ts", 't'[f_ts], "ct", 't'[f_ctime], "c2", 't'[f_cast_t],
    "tc1", 't'[f_tchar], "tc2", 't'[f_tchar12], "tdf", 't'[f_tdate_f], "ttf", 't'[f_tts_f]) ORDER BY [id]`;
  const winQ = `EVALUATE SELECTCOLUMNS('t', "id", 't'[id], "nt", 't'[w_ntile], "pr", 't'[w_prank], "cd", 't'[w_cdist],
    "fv", 't'[w_fv], "lv", 't'[w_lv], "nv", 't'[w_nv], "l3", 't'[w_lag3], "d3", 't'[w_lead3]) ORDER BY [id]`;
  const aggQ = `EVALUATE SUMMARIZECOLUMNS('t'[grp],
    "sds", [m_sd_s], "sds2", [m_sd_s2], "sdp", [m_sd_p], "vs", [m_var_s], "vs2", [m_var_s2], "vp", [m_var_p],
    "med", [m_med], "pc", [m_pcont], "pcd", [m_pcont_d], "pd", [m_pdisc], "pdd", [m_pdisc_d],
    "adc", [m_apx_dc], "ap", [m_apx_p], "sd", [m_sum_d], "cdf", [m_cnt_df], "cc", [m_cnt_case]) ORDER BY 't'[grp]`;

  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const c = createCompiler(model, { dialect });
    for (const q of [allColsQ, winQ, aggQ]) {
      const { sql } = c.compile(q);
      assert.match(sql, /select/i, `${dialect}: ${q.slice(0, 40)}`);
    }
  }

  // Execute on DuckDB and verify exact results!
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE t (id INT, grp VARCHAR, s VARCHAR, x DOUBLE, y DOUBLE, ts TIMESTAMP, dstr VARCHAR);
      INSERT INTO t VALUES
        (1, 'A', '  a1b,22,c3  ', 10, 10, TIMESTAMP '2024-01-15 14:30:45.123', '15/01/2024'),
        (2, 'A', 'xxa|b,two,xx', 20, 0, TIMESTAMP '2024-07-04 08:05:09.500', '04/07/2024'),
        (3, 'A', '  a  b  ', 20, -20, TIMESTAMP '2024-12-31 00:00:00.000', '31/12/2024'),
        (4, 'A', 'Ab123', 30, -30, TIMESTAMP '2024-01-01 23:59:59.000', '01/01/2024'),
        (5, 'B', NULL, 100, 0, NULL, NULL);`);
    const c = createCompiler(model);
    const num = v => (v == null ? null : typeof v === 'bigint' ? Number(v) : v);

    // 1. String + trig + date/time scalars
    const r1 = (await con.runAndReadAll(c.compile(allColsQ).sql)).getRowsJS();
    // Row 1: '  a1b,22,c3  '
    assert.deepEqual(r1[0].slice(1, 15).map(num),
      ['a1b,22,c3', 'a1b,22,c3  ', '  a1b,22,c3', 'a1b,22,c3', 'a1b,22,c3', 'a1b,22,c3', '22', '', true, '1', 'a#b,#,c#', 3, true, true]);
    // Row 2: 'xxa|b,two,xx' -> TRIM(BOTH 'x'), SPLIT_PART handles '|' inside string
    assert.deepEqual(r1[1].slice(4, 15).map(num),
      ['a|b,two,', 'a|b,two,xx', 'xxa|b,two,', 'two', '', false, null, 'xxa|b,two,xx', 0, false, false]);
    // Row 3: '  a  b  ' -> SQL TRIM preserves internal double spaces!
    assert.equal(r1[2][1], 'a  b');
    // Row 4: 'Ab123' -> LIKE is case-sensitive (false), ILIKE is case-insensitive (false for 'A_B%' since 'b' is pos 2)
    assert.equal(r1[3][13], false);
    assert.equal(r1[3][10], '123');
    // Row 5: NULL propagates across all strict functions
    assert.deepEqual(r1[4].slice(1, 15), Array(14).fill(null));

    // Trig: SIN(30)=0.5, COS(60)=0.5, TAN(45)=1, ASIN(0.5)=30, ACOS(0.5)=60, ATAN(1)=45, ATAN2(10,10)=45, ATAN2(-20,20)=-45
    assert.deepEqual(r1[0].slice(15, 22), [0.5, 0.5, 1, 30, 60, 45, 45]);
    assert.equal(r1[2][21], -45);
    assert.equal(r1[4][21], 0); // ATAN2(0, 100) = 0

    // Dates: 2024-01-15 14:30:45.123 -> ISO week 3, ms 123, TO_CHAR 24h & 12h, TO_DATE('15/01/2024','DD/MM/YYYY')
    assert.equal(Number(r1[0][22]), 3);
    assert.equal(Number(r1[0][23]), 123);
    assert.equal(r1[0][29], '2024-01-15 14:30:45');
    assert.equal(r1[0][30], 'Jan 15, 2024 02:30 PM');
    const isoDate = v => (v instanceof Date ? v.toISOString().slice(0, 10) : new Date(v.days * 86400000).toISOString().slice(0, 10));
    assert.equal(isoDate(r1[0][31]), '2024-01-15');
    assert.equal(r1[4][22], null);
    assert.equal(r1[4][29], null);
    assert.equal(r1[4][31], null);

    // 2. Window functions
    const rw = (await con.runAndReadAll(c.compile(winQ).sql)).getRowsJS().map(r => r.map(num));
    assert.deepEqual(rw, [
      [1, 1, 0, 0.25, 10, 30, 20, -99, 20],
      [2, 1, 1 / 3, 0.75, 10, 30, 20, 10, 20],
      [3, 2, 1 / 3, 0.75, 10, 30, 20, 20, 30],
      [4, 2, 1, 1, 10, 30, 20, 20, -88],
      [5, 1, 0, 1, 100, 100, null, -99, -88],
    ]);

    // 3. Aggregates: group A = [10, 20, 20, 30], group B = [100] (single row: sample stddev/var = NULL, pop = 0)
    const ra = (await con.runAndReadAll(c.compile(aggQ).sql)).getRowsJS().map(r => r.map(v => (typeof v === 'number' ? Number(v.toPrecision(9)) : num(v))));
    assert.deepEqual(ra[0], [
      'A',
      Number(Math.sqrt(200 / 3).toPrecision(9)), Number(Math.sqrt(200 / 3).toPrecision(9)), Number(Math.sqrt(50).toPrecision(9)),
      Number((200 / 3).toPrecision(9)), Number((200 / 3).toPrecision(9)), 50,
      20, 20, 22.5, 20, 20,
      3, 20, 60, 2, 3,
    ]);
    assert.deepEqual(ra[1], [
      'B',
      null, null, 0,
      null, null, 0,
      100, 100, 100, 100, 100,
      1, 100, 100, 1, 1,
    ]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie main (#1010, #1072, #1082, #1083): IS DISTINCT FROM filters, WITHIN GROUP Layer 3 lowering, reserved JSON names, empty quoted identifiers', async () => {
  // #1083: empty quoted identifiers ("") are rejected in OSSIE_SQL_2026.
  assert.throws(() => fieldDax('""', 't', [{ name: 'a', source: 'a' }]), /unexpected/);
  assert.equal(sourceColumnOf('""'), null);

  // #1082: JSON result binding quotes SQL reserved identifiers (e.g., metric named "order").
  const oddDoc = {
    version: '0.3.0.dev0',
    name: 'odd_model',
    datasets: [{ name: 'orders', source: 'orders', fields: [{ name: 'amount', expression: { sql: 'amount' }, datatype: 'Decimal' }] }],
    metrics: [{ name: 'order', expression: { sql: 'SUM(orders.amount)' }, datatype: 'Decimal' }],
  };
  assert.deepEqual(wideToSql(oddDoc, { metrics: ['order'] }, { binding: 'json' }).columns, [
    { name: '"order"', expression: '"order"', sql_name: 'order' },
  ]);

  // #1072: WITHIN GROUP (ORDER BY ...) and FILTER (WHERE ...) stay attached to their aggregate in Layer 3 lowering.
  const wgDoc = {
    version: '0.3.0.dev0',
    name: 'shop_wg',
    datasets: [
      { name: 'orders', source: 'orders', fields: [
        { name: 'amount', expression: { sql: 'amount' }, datatype: 'Decimal' },
        { name: 'cid', expression: { sql: 'cid' }, datatype: 'Integer' },
      ] },
      { name: 'customers', source: 'customers', fields: [
        { name: 'cid', expression: { sql: 'cid' }, datatype: 'Integer' },
        { name: 'region', expression: { sql: 'region' }, datatype: 'String' },
      ] },
    ],
    relationships: [{ name: 'r', from: 'orders', to: 'customers', from_columns: ['cid'], to_columns: ['cid'] }],
    metrics: [
      { name: 'p50', expression: { sql: 'PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY orders.amount)' } },
      { name: 'p50f', expression: { sql: 'PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY orders.amount) FILTER (WHERE orders.amount > 50)' } },
      { name: 'bad_filter', expression: { sql: "PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY orders.amount) FILTER (WHERE customers.region = 'EAST')" } },
    ],
  };
  assert.match(compileWide(wgDoc, { dimensions: ['customers.region'], metrics: ['p50', 'p50f'] }).sql, /SELECT/i);
  assert.throws(() => wideToSql(wgDoc, { dimensions: ['customers.region'], metrics: ['bad_filter'] }), e => e.wide === 'E_AMBIGUOUS_MEASURE_GRAIN');

  // #1010 (a33): IS DISTINCT FROM in a wide-table filter keeps unmatched/NULL rows.
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`
      CREATE TABLE customers (cid INT, region VARCHAR);
      INSERT INTO customers VALUES (1, 'EAST'), (2, 'WEST'), (3, NULL);
      CREATE TABLE orders (oid INT, cid INT, amount INT);
      INSERT INTO orders VALUES (1, 1, 100), (2, 2, 200), (3, 3, 40), (4, 99, 25);
    `);
    const qDoc = {
      version: '0.3.0.dev0',
      name: 'dist_model',
      datasets: [
        { name: 'orders', source: 'orders', fields: [
          { name: 'oid', expression: { sql: 'oid' }, datatype: 'Integer' },
          { name: 'cid', expression: { sql: 'cid' }, datatype: 'Integer' },
          { name: 'amount', expression: { sql: 'amount' }, datatype: 'Integer' },
        ], metrics: [{ name: 'total', expression: { sql: 'SUM(amount)' }, datatype: 'Integer' }] },
        { name: 'customers', source: 'customers', primary_key: ['cid'], fields: [
          { name: 'cid', expression: { sql: 'cid' }, datatype: 'Integer' },
          { name: 'region', expression: { sql: 'region' }, datatype: 'String' },
        ] },
      ],
      relationships: [{ name: 'r', from: 'orders', to: 'customers', from_columns: ['cid'], to_columns: ['cid'] }],
    };
    const { sql } = compileWide(qDoc, { metrics: ['orders.total'], filters: ["customers.region IS DISTINCT FROM 'WEST'"] });
    const rows = (await con.runAndReadAll(sql)).getRowsJS();
    assert.equal(Number(rows[0][0]), 165);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie windowed SQL metrics (cumulative_sales, brand_rank_in_store, monthly_sales_change, OVER (), PARTITION BY) compile, execute across all plans, round-trip, and validate GROUP BY', async () => {
  const doc = {
    version: '0.3.0.dev0',
    name: 'tpcds_win',
    datasets: [
      { name: 'store_sales', source: 'store_sales', primary_key: ['ss_item_sk', 'ss_ticket_number'], fields: [
        { name: 'ss_item_sk', expression: { sql: 'ss_item_sk' }, datatype: 'Integer' },
        { name: 'ss_ticket_number', expression: { sql: 'ss_ticket_number' }, datatype: 'Integer' },
        { name: 'ss_sold_date_sk', expression: { sql: 'ss_sold_date_sk' }, datatype: 'Integer' },
        { name: 'ss_store_sk', expression: { sql: 'ss_store_sk' }, datatype: 'Integer' },
        { name: 'ss_quantity', expression: { sql: 'ss_quantity' }, datatype: 'Integer' },
        { name: 'ss_ext_sales_price', expression: { sql: 'ss_ext_sales_price' }, datatype: 'Decimal' },
      ], metrics: [
        { name: 'total_qty', expression: { sql: 'SUM(ss_quantity)' }, datatype: 'Integer' },
      ] },
      { name: 'date_dim', source: 'date_dim', primary_key: ['d_date_sk'], fields: [
        { name: 'd_date_sk', expression: { sql: 'd_date_sk' }, datatype: 'Integer' },
        { name: 'd_date', expression: { sql: 'd_date' }, datatype: 'Date' },
        { name: 'd_year', expression: { sql: 'd_year' }, datatype: 'Integer' },
        { name: 'd_moy', expression: { sql: 'd_moy' }, datatype: 'Integer' },
      ] },
      { name: 'item', source: 'item', primary_key: ['i_item_sk'], fields: [
        { name: 'i_item_sk', expression: { sql: 'i_item_sk' }, datatype: 'Integer' },
        { name: 'i_brand', expression: { sql: 'i_brand' }, datatype: 'String' },
      ] },
      { name: 'store', source: 'store', primary_key: ['s_store_sk'], fields: [
        { name: 's_store_sk', expression: { sql: 's_store_sk' }, datatype: 'Integer' },
      ] },
    ],
    relationships: [
      { name: 'r_d', from: 'store_sales', to: 'date_dim', from_columns: ['ss_sold_date_sk'], to_columns: ['d_date_sk'] },
      { name: 'r_i', from: 'store_sales', to: 'item', from_columns: ['ss_item_sk'], to_columns: ['i_item_sk'] },
      { name: 'r_s', from: 'store_sales', to: 'store', from_columns: ['ss_store_sk'], to_columns: ['s_store_sk'] },
    ],
    metrics: [
      { name: 'total_sales', expression: { sql: 'SUM(store_sales.ss_ext_sales_price)' }, datatype: 'Decimal' },
      { name: 'cumulative_sales', expression: { sql: 'SUM(SUM(store_sales.ss_ext_sales_price)) OVER (ORDER BY date_dim.d_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)' }, datatype: 'Decimal' },
      { name: 'brand_rank_in_store', expression: { sql: 'RANK() OVER (PARTITION BY store.s_store_sk ORDER BY SUM(store_sales.ss_ext_sales_price) DESC)' }, datatype: 'Integer' },
      { name: 'monthly_sales_change', expression: { sql: 'SUM(store_sales.ss_ext_sales_price) - LAG(SUM(store_sales.ss_ext_sales_price), 1) OVER (ORDER BY date_dim.d_year, date_dim.d_moy)' }, datatype: 'Decimal' },
      { name: 'share_of_total', expression: { sql: 'SUM(store_sales.ss_ext_sales_price) / SUM(SUM(store_sales.ss_ext_sales_price)) OVER ()' }, datatype: 'Float' },
      { name: 'share_of_store', expression: { sql: 'SUM(store_sales.ss_ext_sales_price) / SUM(SUM(store_sales.ss_ext_sales_price)) OVER (PARTITION BY store.s_store_sk)' }, datatype: 'Float' },
      { name: 'cum_qty', expression: { sql: 'SUM(AGG(store_sales.total_qty)) OVER (ORDER BY date_dim.d_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)' }, datatype: 'Integer' },
    ],
  };

  const skipped = [];
  const bim = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped, []);

  // Round-trip preserves original Ossie SQL expressions losslessly.
  const back = tmslToOssie(bim, doc.name);
  assert.deepEqual(
    back.metrics.map(m => [m.name, m.expression]),
    doc.metrics.map(m => [m.name, m.expression]),
  );

  // Layer 3 wide-table compliance still rejects windowed model-scoped metrics.
  assert.throws(() => wideToSql(doc, { dimensions: ['date_dim.d_date'], metrics: ['cumulative_sales'] }), e => e.wide === 'E_DEFERRED_WINDOWED_METRIC');

  const model = tmslToModel(bim);
  const compiler = createCompiler(model, { dialect: 'duckdb' });

  // describe() reports accurate types without failing.
  const types = Object.fromEntries(compiler.describe().measures.map(m => [m.name, m.type]));
  assert.equal(types.cumulative_sales, 'decimal');
  assert.equal(types.brand_rank_in_store, 'int');
  assert.equal(types.monthly_sales_change, 'decimal');
  assert.equal(types.share_of_total, 'double');

  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`
      CREATE TABLE date_dim (d_date_sk INT, d_date DATE, d_year INT, d_moy INT);
      INSERT INTO date_dim VALUES (1, DATE '2024-01-10', 2024, 1), (2, DATE '2024-02-10', 2024, 2), (3, DATE '2024-03-10', 2024, 3);
      CREATE TABLE item (i_item_sk INT, i_brand VARCHAR);
      INSERT INTO item VALUES (1, 'Alpha'), (2, 'Beta'), (3, 'Gamma');
      CREATE TABLE store (s_store_sk INT);
      INSERT INTO store VALUES (10), (20);
      CREATE TABLE store_sales (ss_item_sk INT, ss_ticket_number INT, ss_sold_date_sk INT, ss_store_sk INT, ss_quantity INT, ss_ext_sales_price DECIMAL(10,2));
      INSERT INTO store_sales VALUES
        (1, 100, 1, 10, 2, 100.00), (2, 101, 1, 10, 3, 250.00), (3, 102, 1, 10, 4, 250.00),
        (1, 103, 2, 10, 1, 50.00),  (2, 104, 2, 20, 5, 400.00),
        (1, 105, 3, 20, 2, 120.00), (3, 106, 3, 20, 3, 80.00);
    `);

    const norm = rs => rs.map(r => r.map(v => {
      if (v == null) return null;
      if (typeof v === 'bigint') return Number(v);
      if (typeof v === 'object' && 'days' in v) return new Date(v.days * 86400000).toISOString().slice(0, 10);
      if (typeof v === 'object' && 'value' in v && 'scale' in v) return Number(v.value) / 10 ** v.scale;
      return typeof v === 'number' ? Math.round(v * 1e9) / 1e9 : v;
    }));

    const cases = [
      ['cumulative_sales',
        'SELECT date_dim.d_date, AGG(cumulative_sales) AS cum FROM tpcds_win GROUP BY date_dim.d_date ORDER BY date_dim.d_date',
        'SELECT d.d_date, SUM(SUM(s.ss_ext_sales_price)) OVER (ORDER BY d.d_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) FROM store_sales s JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk GROUP BY d.d_date ORDER BY d.d_date'],
      ['brand_rank_in_store (store + brand)',
        'SELECT store.s_store_sk, item.i_brand, AGG(total_sales) AS sales, AGG(brand_rank_in_store) AS rk FROM tpcds_win GROUP BY ALL ORDER BY store.s_store_sk, item.i_brand',
        'SELECT st.s_store_sk, i.i_brand, SUM(s.ss_ext_sales_price), RANK() OVER (PARTITION BY st.s_store_sk ORDER BY SUM(s.ss_ext_sales_price) DESC NULLS FIRST) FROM store_sales s JOIN store st ON s.ss_store_sk = st.s_store_sk JOIN item i ON s.ss_item_sk = i.i_item_sk GROUP BY st.s_store_sk, i.i_brand ORDER BY st.s_store_sk, i.i_brand'],
      ['brand_rank_in_store (store only)',
        'SELECT store.s_store_sk, AGG(brand_rank_in_store) AS rk FROM tpcds_win GROUP BY ALL ORDER BY store.s_store_sk',
        'SELECT st.s_store_sk, RANK() OVER (PARTITION BY st.s_store_sk ORDER BY SUM(s.ss_ext_sales_price) DESC NULLS FIRST) FROM store_sales s JOIN store st ON s.ss_store_sk = st.s_store_sk GROUP BY st.s_store_sk ORDER BY st.s_store_sk'],
      ['monthly_sales_change (SQL NULL propagation)',
        'SELECT date_dim.d_year, date_dim.d_moy, AGG(monthly_sales_change) AS chg FROM tpcds_win GROUP BY ALL ORDER BY date_dim.d_year, date_dim.d_moy',
        'SELECT d.d_year, d.d_moy, SUM(s.ss_ext_sales_price) - LAG(SUM(s.ss_ext_sales_price), 1) OVER (ORDER BY d.d_year ASC NULLS LAST, d.d_moy ASC NULLS LAST) FROM store_sales s JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk GROUP BY d.d_year, d.d_moy ORDER BY d.d_year, d.d_moy'],
      ['share_of_total OVER () + share_of_store PARTITION BY',
        'SELECT store.s_store_sk, item.i_brand, AGG(share_of_total) AS stot, AGG(share_of_store) AS sstore FROM tpcds_win GROUP BY ALL ORDER BY store.s_store_sk, item.i_brand',
        'SELECT st.s_store_sk, i.i_brand, CAST(SUM(s.ss_ext_sales_price) AS DOUBLE) / SUM(SUM(s.ss_ext_sales_price)) OVER (), CAST(SUM(s.ss_ext_sales_price) AS DOUBLE) / SUM(SUM(s.ss_ext_sales_price)) OVER (PARTITION BY st.s_store_sk) FROM store_sales s JOIN store st ON s.ss_store_sk = st.s_store_sk JOIN item i ON s.ss_item_sk = i.i_item_sk GROUP BY st.s_store_sk, i.i_brand ORDER BY st.s_store_sk, i.i_brand'],
      ['cum_qty (AGG(ds.metric)) + WHERE + HAVING + scalar wrapper',
        'SELECT date_dim.d_date, ROUND(AGG(cum_qty) * 1.5, 2) AS q15 FROM tpcds_win WHERE date_dim.d_moy >= 2 GROUP BY ALL HAVING AGG(total_sales) > 100 ORDER BY date_dim.d_date',
        'SELECT d.d_date, ROUND(SUM(SUM(s.ss_quantity)) OVER (ORDER BY d.d_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) * 1.5, 2) FROM store_sales s JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk WHERE d.d_moy >= 2 GROUP BY d.d_date HAVING SUM(s.ss_ext_sales_price) > 100 ORDER BY d.d_date'],
    ];

    for (const [label, q, refSql] of cases) {
      const want = norm((await con.runAndReadAll(refSql)).getRowsJS());
      for (const planOpt of [{ unnest: true }, { optimize: true }]) {
        const { sql } = compiler.planSql(compiler.sqlToDax(q).dax, planOpt);
        const got = norm((await con.runAndReadAll(sql)).getRowsJS());
        assert.deepEqual(got, want, label);
      }
    }

    // All 4 built-in dialects compile every windowed metric query cleanly.
    for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
      const dc = createCompiler(model, { dialect });
      for (const [, q] of cases) assert.match(dc.compile(q).sql, /SELECT/i, dialect);
    }

    // Validation & error messages.
    assert.throws(() => compiler.compile('SELECT AGG(cumulative_sales) FROM tpcds_win'), /requires date_dim\.d_date in GROUP BY/);
    assert.throws(() => compiler.compile('SELECT item.i_brand, AGG(brand_rank_in_store) FROM tpcds_win GROUP BY ALL'), /requires store\.s_store_sk in GROUP BY/);
    assert.throws(() => compiler.compile('SELECT date_dim.d_date, AGG(cumulative_sales) AS c FROM tpcds_win GROUP BY ALL HAVING c > 100'), /cannot be used in HAVING/);
    assert.throws(() => compiler.compile('SELECT date_dim.d_date, AGG(cumulative_sales) FROM tpcds_win GROUP BY ROLLUP(date_dim.d_date)'), /ROLLUP/);
    assert.throws(() => compiler.compile('SELECT date_dim.d_date, AGG(total_sales) FROM tpcds_win GROUP BY ALL ORDER BY AGG(cumulative_sales)'), /select windowed metric cumulative_sales/);
    assert.throws(() => compiler.compile('EVALUATE ROW("x", [cumulative_sales])'), /requires a SQL GROUP BY query/);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('dax-sql-duckdb#22: TPC-DS windowed Ossie SQL metrics via readModel + createViews (exact queries, SHOW/DESCRIBE, whole-partition WINDOW without icu_sort_key)', async () => {
  const yamlText = `
version: 0.3.0.dev0
name: ossie_model
datasets:
  - name: store_sales
    source: store_sales
    primary_key: [ss_item_sk, ss_ticket_number]
    fields:
      - name: ss_item_sk
        expression: { sql: ss_item_sk }
        datatype: Integer
      - name: ss_ticket_number
        expression: { sql: ss_ticket_number }
        datatype: Integer
      - name: ss_sold_date_sk
        expression: { sql: ss_sold_date_sk }
        datatype: Integer
      - name: ss_store_sk
        expression: { sql: ss_store_sk }
        datatype: Integer
      - name: ss_ext_sales_price
        expression: { sql: ss_ext_sales_price }
        datatype: Decimal
  - name: date_dim
    source: date_dim
    primary_key: [d_date_sk]
    fields:
      - name: d_date_sk
        expression: { sql: d_date_sk }
        datatype: Integer
      - name: d_date
        expression: { sql: d_date }
        datatype: Date
      - name: d_year
        expression: { sql: d_year }
        datatype: Integer
      - name: d_moy
        expression: { sql: d_moy }
        datatype: Integer
  - name: item
    source: item
    primary_key: [i_item_sk]
    fields:
      - name: i_item_sk
        expression: { sql: i_item_sk }
        datatype: Integer
      - name: i_brand
        expression: { sql: i_brand }
        datatype: String
  - name: store
    source: store
    primary_key: [s_store_sk]
    fields:
      - name: s_store_sk
        expression: { sql: s_store_sk }
        datatype: Integer
relationships:
  - name: r_date
    from: store_sales
    from_columns: [ss_sold_date_sk]
    to: date_dim
    to_columns: [d_date_sk]
  - name: r_item
    from: store_sales
    from_columns: [ss_item_sk]
    to: item
    to_columns: [i_item_sk]
  - name: r_store
    from: store_sales
    from_columns: [ss_store_sk]
    to: store
    to_columns: [s_store_sk]
metrics:
  - name: total_sales
    expression:
      sql: SUM(store_sales.ss_ext_sales_price)
    datatype: Decimal
  - name: cumulative_sales
    expression:
      sql: SUM(SUM(store_sales.ss_ext_sales_price)) OVER (ORDER BY date_dim.d_date ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
    datatype: Decimal
  - name: brand_rank_in_store
    expression:
      sql: RANK() OVER (PARTITION BY store.s_store_sk ORDER BY SUM(store_sales.ss_ext_sales_price) DESC)
    datatype: Integer
  - name: monthly_sales_change
    expression:
      sql: SUM(store_sales.ss_ext_sales_price) - LAG(SUM(store_sales.ss_ext_sales_price), 1) OVER (ORDER BY date_dim.d_year, date_dim.d_moy)
    datatype: Decimal
  - name: share_of_total
    expression:
      sql: SUM(store_sales.ss_ext_sales_price) / SUM(SUM(store_sales.ss_ext_sales_price)) OVER ()
    datatype: Float
  - name: share_of_store
    expression:
      sql: SUM(store_sales.ss_ext_sales_price) / SUM(SUM(store_sales.ss_ext_sales_price)) OVER (PARTITION BY store.s_store_sk)
    datatype: Float
`;
  const { bim, skipped } = readModel('tpcds_semantic_model.yaml', yamlText, { parseYaml: parse });
  assert.deepEqual(skipped, []);
  const views = createViews({ dialect: 'duckdb' });
  views.define('ossie_model', tmslToModel(bim));

  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`
      CREATE TABLE date_dim (d_date_sk INT, d_date DATE, d_year INT, d_moy INT);
      INSERT INTO date_dim VALUES (1, DATE '2024-01-10', 2024, 1), (2, DATE '2024-02-10', 2024, 2), (3, DATE '2024-03-10', 2024, 3);
      CREATE TABLE item (i_item_sk INT, i_brand VARCHAR);
      INSERT INTO item VALUES (1, 'Alpha'), (2, 'Beta'), (3, 'Gamma');
      CREATE TABLE store (s_store_sk INT);
      INSERT INTO store VALUES (10), (20);
      CREATE TABLE store_sales (ss_sold_date_sk INT, ss_item_sk INT, ss_ticket_number INT, ss_store_sk INT, ss_ext_sales_price DECIMAL(10,2));
      INSERT INTO store_sales VALUES
        (1, 1, 100, 10, 100.00), (1, 2, 101, 10, 250.00), (1, 3, 102, 10, 250.00),
        (2, 1, 103, 10, 50.00),  (2, 2, 104, 20, 400.00),
        (3, 1, 105, 20, 120.00), (3, 3, 106, 20, 80.00);
    `);

    const norm = rs => rs.map(r => r.map(v => {
      if (v == null) return null;
      if (typeof v === 'bigint') return Number(v);
      if (v instanceof Date) return v.toISOString().slice(0, 10);
      if (typeof v === 'object' && 'days' in v) return new Date(v.days * 86400000).toISOString().slice(0, 10);
      if (typeof v === 'object' && 'micros' in v) return new Date(Number(v.micros) / 1000).toISOString().slice(0, 10);
      if (typeof v === 'object' && 'value' in v && 'scale' in v) return Number(v.value) / 10 ** v.scale;
      return typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v;
    }));
    const runView = async sql => {
      const [out] = views.rewrite(sql);
      assert.ok(out?.sql, sql);
      return { sql: out.sql, rows: norm((await con.runAndReadAll(out.sql)).getRowsJS()) };
    };

    // SHOW SEMANTIC METRICS and DESCRIBE SEMANTIC VIEW expose every windowed metric without errors.
    const shown = await runView('SHOW SEMANTIC METRICS IN ossie_model');
    assert.equal(shown.rows.length, 6);
    const described = await runView(`SELECT column_name, column_type FROM (DESCRIBE SEMANTIC VIEW ossie_model)
      WHERE column_name IN ('cumulative_sales', 'brand_rank_in_store', 'monthly_sales_change', 'share_of_total')
      ORDER BY column_name`);
    assert.deepEqual(described.rows, [
      ['brand_rank_in_store', 'BIGINT'],
      ['cumulative_sales', 'DOUBLE'],
      ['monthly_sales_change', 'DOUBLE'],
      ['share_of_total', 'DOUBLE'],
    ]);

    // Exact query 1 from djouallah/dax-sql-duckdb#22 (metric first, explicit GROUP BY date_dim.d_date).
    const q1 = await runView('SELECT * FROM (select agg(cumulative_sales), date_dim.d_date from ossie_model group by date_dim.d_date) ORDER BY 2');
    assert.deepEqual(q1.rows, [[600, '2024-01-10'], [1050, '2024-02-10'], [1250, '2024-03-10']]);

    // Exact query 2 from djouallah/dax-sql-duckdb#22 (metric first, store only, GROUP BY ALL).
    const q2 = await runView('SELECT * FROM (select agg(brand_rank_in_store), store.s_store_sk from ossie_model group by all) ORDER BY 2');
    assert.deepEqual(q2.rows, [[1, 10], [1, 20]]);

    // brand_rank_in_store at (store, brand) grain preserves ties (1, 1, 3).
    const q3 = await runView('SELECT * FROM (SELECT store.s_store_sk, item.i_brand, AGG(total_sales) AS sales, AGG(brand_rank_in_store) AS rk FROM ossie_model GROUP BY ALL) ORDER BY 1, 2');
    assert.deepEqual(q3.rows, [
      [10, 'Alpha', 150, 3], [10, 'Beta', 250, 1], [10, 'Gamma', 250, 1],
      [20, 'Alpha', 120, 2], [20, 'Beta', 400, 1], [20, 'Gamma', 80, 3],
    ]);

    // monthly_sales_change: first month has no prior month -> NULL.
    const q4 = await runView('SELECT * FROM (SELECT date_dim.d_year, date_dim.d_moy, AGG(monthly_sales_change) AS chg FROM ossie_model GROUP BY ALL) ORDER BY 1, 2');
    assert.deepEqual(q4.rows, [[2024, 1, null], [2024, 2, -150], [2024, 3, -250]]);

    // Whole-partition OVER () and OVER (PARTITION BY ...) grouped by string column item.i_brand
    // must NOT synthesize ROW_NUMBER() or icu_sort_key() (breaks DuckDB builds without ICU).
    const q5 = await runView(`SELECT * FROM (
      SELECT store.s_store_sk, item.i_brand, AGG(share_of_total) AS stot, AGG(share_of_store) AS sstore
      FROM ossie_model GROUP BY ALL
    ) ORDER BY 1, 2`);
    assert.doesNotMatch(q5.sql, /\bicu_sort_key\b/i, 'whole-partition WINDOW must not emit icu_sort_key');
    assert.doesNotMatch(q5.sql, /\bROW_NUMBER\s*\(/i, 'whole-partition WINDOW must not emit ROW_NUMBER()');
    assert.deepEqual(q5.rows, [
      [10, 'Alpha', 0.12, 0.2308], [10, 'Beta', 0.2, 0.3846], [10, 'Gamma', 0.2, 0.3846],
      [20, 'Alpha', 0.096, 0.2],   [20, 'Beta', 0.32, 0.6667], [20, 'Gamma', 0.064, 0.1333],
    ]);

    // WHERE filter applies before post-aggregation windowing.
    const q6 = await runView('SELECT * FROM (SELECT date_dim.d_date, AGG(cumulative_sales) AS cum FROM ossie_model WHERE date_dim.d_moy >= 2 GROUP BY ALL) ORDER BY 1');
    assert.deepEqual(q6.rows, [['2024-02-10', 450], ['2024-03-10', 650]]);

    // Error cases through views.rewrite.
    assert.throws(() => views.rewrite('SELECT AGG(cumulative_sales) FROM ossie_model'), /requires date_dim\.d_date in GROUP BY/);
    assert.throws(() => views.rewrite('SELECT date_dim.d_date, AGG(cumulative_sales) AS cum FROM ossie_model GROUP BY ALL HAVING cum > 500'), /cannot be used in HAVING/);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie SQL validates inline window frames even when the function ignores the frame', () => {
  const skipped = [];
  const fields = [
    'ROW_NUMBER() OVER (ORDER BY id GROUPS 2 PRECEDING)',
    'ROW_NUMBER() OVER (ORDER BY id ROWS BETWEEN 1 PRECEDING AND 2)',
    'SUM(id) OVER (ROWS 1)',
    'SUM(id) OVER w',
    'SUM(id) OVER (w ORDER BY id)',
  ].map((sql, i) => ({ name: `bad${i}`, datatype: 'Integer', expression: { sql } }));
  ossieToTmsl({
    name: 'frames', version: OSSIE.version,
    datasets: [{ name: 't', source: 't', fields: [{ name: 'id', datatype: 'Integer', expression: { sql: 'id' } }, ...fields],
      metrics: [{ name: 'total', expression: { sql: 'SUM(id)' } }] }],
    metrics: [{ name: 'bad_agg', expression: { sql: 'AGG(t.total) OVER w' } }],
  }, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped.map(s => s.name), [...fields.map(f => f.name), 'bad_agg']);
  assert.match(skipped.at(-1).why, /AGG does not take an OVER/);
});

test('Ossie main (#1085, #1100, #1102, #1087) and dax-sql-duckdb#23: Unicode identifiers, window EXCLUDE, Layer 3 APPROX_PERCENTILE & nested aggregates, NULL date extract on DuckDB', async () => {
  // #1085: Unicode letters in regular identifiers (café, größe) parse in OSSIE_SQL_2026.
  const skipped = [];
  const doc = {
    version: OSSIE.version,
    name: 'ossie_1ecb',
    datasets: [{
      name: 'sales',
      source: 'sales',
      primary_key: ['id'],
      fields: [
        { name: 'id', datatype: 'Integer', expression: { sql: 'id' } },
        { name: 'café', datatype: 'Float', expression: { sql: 'café' } },
        { name: 'größe', datatype: 'Float', expression: { sql: 'größe' } },
        { name: 'd', datatype: 'Date', expression: { sql: 'd' } },
        { name: 'sum_unicode', datatype: 'Float', expression: { sql: 'café + größe' } },
        // #1100: EXCLUDE in portable window frames is rejected.
        { name: 'bad_excl_row', datatype: 'Float', expression: { sql: 'SUM(café) OVER (ORDER BY id ROWS 2 PRECEDING EXCLUDE CURRENT ROW)' } },
        { name: 'bad_excl_no', datatype: 'Float', expression: { sql: 'SUM(café) OVER (ORDER BY id RANGE UNBOUNDED PRECEDING EXCLUDE NO OTHERS)' } },
        // dax-sql-duckdb#23: date extract/trunc/diff on untyped NULL expressions.
        { name: 'day_null', datatype: 'Integer', expression: { sql: 'DAY(CASE WHEN id > 0 THEN NULL END)' } },
        { name: 'ext_day_null', datatype: 'Integer', expression: { sql: 'EXTRACT(DAY FROM CASE WHEN id > 0 THEN NULL END)' } },
        { name: 'trunc_null', datatype: 'Date', expression: { sql: "DATE_TRUNC('month', CASE WHEN id > 0 THEN NULL END)" } },
        { name: 'diff_null', datatype: 'Integer', expression: { sql: "DATEDIFF('day', CASE WHEN id > 0 THEN NULL END, CASE WHEN id > 0 THEN NULL END)" } },
      ],
      metrics: [
        { name: 'total_cafe', datatype: 'Float', expression: { sql: 'SUM(café)' } },
      ],
    }],
    metrics: [
      { name: 'p50_cafe', datatype: 'Float', expression: { sql: 'APPROX_PERCENTILE(sales.café, 0.5)' } },
      { name: 'nested_agg', datatype: 'Float', expression: { sql: 'SUM(MAX(sales.café))' } },
      { name: 'nested_filter_agg', datatype: 'Float', expression: { sql: 'SUM(sales.café) FILTER (WHERE COUNT(sales.id) > 1)' } },
      { name: 'win_agg', datatype: 'Float', expression: { sql: 'SUM(SUM(sales.café)) OVER ()' } },
    ],
  };

  const tmsl = ossieToTmsl(doc, { onSkip: s => skipped.push(s) });
  assert.deepEqual(skipped.map(s => s.name).sort(), ['bad_excl_no', 'bad_excl_row']);
  for (const s of skipped) assert.match(s.why, /EXCLUDE/);

  // #1102: Layer 3 recognizes APPROX_PERCENTILE in model metrics and rejects it in WHERE.
  const lowered = wideToSql(doc, { metrics: ['p50_cafe'] });
  assert.match(lowered.sql, /AGG\(sales\.__c1\)/);
  assert.throws(() => wideToSql(doc, { metrics: ['sales.total_cafe'], filters: ['APPROX_PERCENTILE(sales.café, 0.5) > 1'] }),
    e => e.wide === 'E_AGGREGATE_IN_WHERE');

  // #1087: Layer 3 rejects same-level nested aggregates (including in FILTER), while windowed metrics still raise E_DEFERRED_WINDOWED_METRIC.
  assert.throws(() => wideToSql(doc, { metrics: ['nested_agg'] }), e => e.wide === 'E_INVALID_QUERY' && /nested aggregate/.test(e.message));
  assert.throws(() => wideToSql(doc, { metrics: ['nested_filter_agg'] }), e => e.wide === 'E_INVALID_QUERY' && /nested aggregate/.test(e.message));
  assert.throws(() => wideToSql(doc, { metrics: ['win_agg'] }), e => e.wide === 'E_DEFERRED_WINDOWED_METRIC');

  // Execute Unicode field/metric and NULL date extract fields on DuckDB.
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  try {
    await con.run(`CREATE TABLE sales (id BIGINT, "café" DOUBLE, "größe" DOUBLE, d DATE);
      INSERT INTO sales VALUES (1, 10.5, 2.5, DATE '2024-03-15');`);
    const compiler = createCompiler(tmslToModel(tmsl), { dialect: 'duckdb' });
    const { sql } = compiler.compile(`EVALUATE SELECTCOLUMNS(sales,
      "u", sales[sum_unicode], "dn", sales[day_null], "en", sales[ext_day_null], "tn", sales[trunc_null], "dfn", sales[diff_null])`);
    const res = await con.runAndReadAll(sql);
    const [row] = res.getRows();
    assert.deepEqual(row, [13, null, null, null, null]);
  } finally {
    con.closeSync();
    db.closeSync();
  }
});

test('Ossie model, dataset, field and metric ai_context round-trips through TMSL/Model, validates shape, and merges across folders and Fabric views (dax-sql-duckdb#26)', () => {
  const base = {
    version: OSSIE.version,
    name: 'demo',
    description: 'Parcel dispatches',
    datasets: [{
      name: 'parcels',
      source: 'dbo.parcels',
      fields: [
        { name: 'zone', datatype: 'String', expression: { sql: 'zone' } },
        { name: 'qty', datatype: 'Integer', expression: { sql: 'qty' } },
      ],
      metrics: [{ name: 'dispatched', expression: { sql: 'SUM(qty)' } }],
    }],
  };

  // Object ai_context on model, dataset, source & calculated fields, SQL & DAX metrics, and model-scoped metrics.
  const aiObj = {
    instructions: 'Use dispatched for parcel volume.\nKeep zone codes unchanged.\n',
    examples: ['-- Total\nSELECT AGG(dispatched) FROM demo;\n', '-- By zone\nSELECT zone, AGG(dispatched) FROM demo GROUP BY ALL;\n'],
    synonyms: ['parcel volume'],
    custom_guidance: { audience: 'analysts', strict: true },
  };
  const docFull = {
    ...base,
    ai_context: aiObj,
    datasets: [{
      ...base.datasets[0],
      ai_context: { synonyms: ['shipments_table'] },
      fields: [
        { name: 'zone', datatype: 'String', ai_context: { synonyms: ['region'] }, expression: { sql: 'zone' } },
        { name: 'qty', datatype: 'Integer', expression: { sql: 'qty' } },
        { name: 'big_qty', datatype: 'Integer', ai_context: 'Calculated qty', expression: { sql: 'qty * 2' } },
      ],
      metrics: [
        { name: 'dispatched', ai_context: { synonyms: ['volume'] }, expression: { sql: 'SUM(qty)' } },
        { name: 'dax_only', ai_context: { instructions: 'DAX metric note' }, expression: { nonportable_dialects: [{ dialect: 'DAX', expression: 'COUNTROWS(parcels)' }] } },
      ],
    }],
    metrics: [
      { name: 'double_dispatched', ai_context: 'Model metric note', expression: { sql: 'AGG(parcels.dispatched) * 2' } },
    ],
  };
  const bimObj = ossieToTmsl(docFull);
  const modelObj = tmslToModel(bimObj);
  assert.deepEqual(modelObj.aiContext, aiObj);
  assert.deepEqual(modelObj.tables[0].aiContext, { synonyms: ['shipments_table'] });
  assert.deepEqual(modelObj.tables[0].columns.find(c => c.name === 'zone').aiContext, { synonyms: ['region'] });
  assert.equal(modelObj.tables[0].columns.find(c => c.name === 'qty').aiContext, undefined);
  assert.equal(modelObj.tables[0].columns.find(c => c.name === 'big_qty').aiContext, 'Calculated qty');
  assert.deepEqual(modelObj.tables[0].measures.find(m => m.name === 'dispatched').aiContext, { synonyms: ['volume'] });
  assert.deepEqual(modelObj.tables[0].measures.find(m => m.name === 'dax_only').aiContext, { instructions: 'DAX metric note' });
  assert.equal(modelObj.tables[0].measures.find(m => m.name === 'double_dispatched').aiContext, 'Model metric note');

  const round = tmslToOssie(bimObj, 'demo');
  assert.deepEqual(round.ai_context, aiObj);
  assert.deepEqual(round.datasets[0].ai_context, { synonyms: ['shipments_table'] });
  assert.deepEqual(round.datasets[0].fields.find(f => f.name === 'zone').ai_context, { synonyms: ['region'] });
  assert.equal('ai_context' in round.datasets[0].fields.find(f => f.name === 'qty'), false);
  assert.equal(round.datasets[0].fields.find(f => f.name === 'big_qty').ai_context, 'Calculated qty');
  assert.deepEqual(round.datasets[0].metrics.find(m => m.name === 'dispatched').ai_context, { synonyms: ['volume'] });
  assert.deepEqual(round.datasets[0].metrics.find(m => m.name === 'dax_only').ai_context, { instructions: 'DAX metric note' });
  assert.equal(round.metrics.find(m => m.name === 'double_dispatched').ai_context, 'Model metric note');

  // String-valued ai_context (including empty string) round-trips verbatim.
  for (const s of ['Keep zone codes unchanged.', '']) {
    const bimStr = ossieToTmsl({ ...base, ai_context: s });
    assert.equal(tmslToModel(bimStr).aiContext, s);
    assert.equal(tmslToOssie(bimStr, 'demo').ai_context, s);
  }

  // Absent ai_context is not in the model's annotation (that it has no DAX is) and generates no defaults.
  const bimNone = ossieToTmsl(base);
  assert.deepEqual(bimNone.model.annotations, [{ name: 'Ossie', value: '{"sqlOnly":true}' }]);
  assert.equal(tmslToModel(bimNone).aiContext, undefined);
  assert.equal('ai_context' in tmslToOssie(bimNone, 'demo'), false);

  // Invalid ai_context types are rejected as INPUT errors at model, dataset, field, and metric levels.
  for (const bad of [[1, 2], 42, true]) {
    assert.throws(() => ossieToTmsl({ ...base, ai_context: bad }), e => e.code === 'INPUT' && /ai_context must be a string or an object/.test(e.message));
  }
  assert.throws(() => ossieToTmsl({ ...base, datasets: [{ ...base.datasets[0], ai_context: 7 }] }), e => e.code === 'INPUT' && /dataset 'parcels': ai_context/.test(e.message));
  assert.throws(() => ossieToTmsl({ ...base, datasets: [{ ...base.datasets[0], fields: [{ name: 'zone', datatype: 'String', ai_context: [], expression: { sql: 'zone' } }] }] }),
    e => e.code === 'INPUT' && /field 'parcels\.zone': ai_context/.test(e.message));
  assert.throws(() => ossieToTmsl({ ...base, datasets: [{ ...base.datasets[0], metrics: [{ name: 'dispatched', ai_context: false, expression: { sql: 'SUM(qty)' } }] }] }),
    e => e.code === 'INPUT' && /metric 'parcels\.dispatched': ai_context/.test(e.message));

  // Ossie folder: preserves ai_context from one file (even if another has null), accepts identical copies, rejects conflicts.
  const f1 = { version: OSSIE.version, name: 'demo', ai_context: null, datasets: base.datasets };
  const f2 = { version: OSSIE.version, name: 'demo', ai_context: aiObj };
  const f3 = { version: OSSIE.version, name: 'demo', ai_context: aiObj };
  const fConflict = { version: OSSIE.version, name: 'demo', ai_context: 'different' };
  assert.deepEqual(tmslToModel(ossieToTmsl({ 'a.yaml': f1, 'b.yaml': f2, 'c.yaml': f3 })).aiContext, aiObj);
  assert.throws(() => ossieToTmsl({ 'a.yaml': f2, 'b.yaml': fConflict }), e => e.code === 'INPUT' && /ai_context differs/.test(e.message));

  // Fabric semantic view (as: 'fabric') also preserves model, dataset, and metric ai_context.
  const fabDoc = {
    version: '0.2.0.dev0',
    name: 'demo',
    description: 'Parcel dispatches',
    ai_context: aiObj,
    datasets: [{ name: 'parcels', source: 'dbo.parcels', ai_context: { synonyms: ['shipments'] } }],
    metrics: [{ name: 'dispatched', ai_context: { synonyms: ['volume'] }, expression: { dialects: [{ dialect: 'DAX', expression: 'SUM(parcels[qty])' }] } }],
  };
  const fabModel = tmslToModel(ossieToTmsl({ 'model.yaml': fabDoc }, { as: 'fabric', columnsOf: () => [{ name: 'zone', type: 'VARCHAR' }, { name: 'qty', type: 'INT' }] }));
  assert.deepEqual(fabModel.aiContext, aiObj);
  assert.deepEqual(fabModel.tables.find(t => t.name === 'parcels').aiContext, { synonyms: ['shipments'] });
  assert.deepEqual(fabModel.tables.find(t => t.name === 'Metrics').measures[0].aiContext, { synonyms: ['volume'] });
});



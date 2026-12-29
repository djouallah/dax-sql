// The public API's contract (DESIGN.md, Contract), as its two clients use it: what a call takes
// and gives, and nothing of how the SQL is written. A test here fails only when the contract
// changes; the SQL, the plan and the passes may change in any commit.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { createCompiler, createViews, DaxError, DuckDBDialect } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { harness, sorted } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';

let h;
before(async () => { h = await harness(bim, setup); });
const model = () => tmslToModel(bim);
const Q = 'EVALUATE SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount], "o", [Orders])';
const inputError = f => assert.throws(f, e => e instanceof DaxError && e.code === 'INPUT');

test('createCompiler takes its documented options and refuses any other, or a value of the wrong kind', () => {
  createCompiler(model(), {
    tableSource: t => `"${t.name}"`, dialect: 'duckdb', columnNames: 'dax', castOutput: { int: s => s }, assumeIntegrity: false,
    trailingSpaces: () => undefined, orphans: () => undefined, user: 'me', roles: [], params: { p: 1 },
  });
  createCompiler(model(), { dialect: new DuckDBDialect(), castOutput: false, roles: 'Paris', tableSource: undefined });
  for (const o of [{ blankRows: false }, { aliasStart: 3 }, { security: [] }, { orphan: () => 1 }]) inputError(() => createCompiler(model(), o));
  for (const o of [{ orphans: true }, { dialect: 'nope' }, { columnNames: 'long' }, { castOutput: 'yes' }, { roles: [1] }, { user: 1 }])
    inputError(() => createCompiler(model(), o));
  inputError(() => createCompiler(model(), []));
});

test('compiling the same query reads changed and removed parameters', async () => {
  const params = { p: 1 };
  const c = createCompiler(model(), { params });
  const query = 'EVALUATE ROW("x", @P)';
  const run = () => h.sql(c.compile(query).sql);
  assert.deepEqual(await run(), [{ x: 1 }]);
  params.p = 2;
  assert.deepEqual(await run(), [{ x: 2 }]);
  params.p = null;
  assert.deepEqual(await run(), [{ x: null }]);
  delete params.p;
  assert.throws(() => c.compile(query), e => e.code === 'SEMANTIC' && /parameter @P has no value/.test(e.message));
});

test('planSqlAll: each EVALUATE\'s planSql, in order; planSql takes one', () => {
  const c = createCompiler(model());
  const two = `${Q}\n${Q}`;
  for (const o of [{}, { correlated: true }, { unnest: true }]) {
    const all = c.planSqlAll(two, o), one = c.planSql(Q, o);
    assert.equal(all.length, 2);
    for (const r of all) assert.deepEqual(r, one);
    assert.deepEqual(c.planSqlAll(Q, o), [one]);
  }
  assert.throws(() => c.planSql(two), /2 EVALUATE statements/);
});

test('the methods\' options and the views\' are checked the same way', () => {
  const c = createCompiler(model());
  for (const o of [{ optimize: false }, { correlated: true }, { unnest: true }]) c.plan(Q, o);
  c.substrait(Q, { correlated: true, inline: true });
  for (const f of [() => c.plan(Q, { optimise: false }), () => c.explain(Q, { correlated: 'yes' }), () => c.planSql(Q, { inline: true }), () => c.planSqlAll(Q, { inline: true }), () => c.substrait(Q, { x: 1 })]) inputError(f);
  const v = createViews({ fullNames: true, dialect: 'duckdb' });
  assert.equal(v.define('m', model(), { path: 'm.bim', db: 'memory', schema: 'main', mode: 'replace', tablesFrom: 'search path', orphans: () => undefined }), 'created');
  // null is no value (OneLake Studio's tablesFrom when its model reads no lakehouse): kept as it is.
  v.define('k', model(), { mode: 'replace', tablesFrom: null, tableSource: undefined });
  assert.equal(v.get('k').tablesFrom, null);
  inputError(() => createViews({ fullName: true }));
  inputError(() => v.define('n', model(), { mode: 'upsert' }));
  inputError(() => v.define('n', model(), { blankRows: false }));
  inputError(() => v.drop('m', { if_exists: true }));
  assert.equal(v.drop('nothing', { ifExists: true }), false);
});

test('compile gives { sql, columns } with the contract\'s type names; the SQL is one SELECT, the same each time', async () => {
  const types = new Set(['int', 'double', 'decimal', 'string', 'datetime', 'bool', 'variant', 'blank']);
  const a = createCompiler(model()).compile(Q), b = createCompiler(model()).compile(Q);
  assert.equal(a.sql, b.sql, 'deterministic');
  assert.ok(!/;\s*$/.test(a.sql));
  assert.deepEqual(a.columns.map(c => c.name), ['Color', 's', 'o']);
  for (const c of a.columns) assert.ok(types.has(c.type), c.type);
  // It runs as a subquery and under EXPLAIN.
  assert.equal((await h.sql(`SELECT COUNT(*) AS n FROM (\n${h.dax.compile(Q).sql}\n)`))[0].n > 0, true);
  await h.sql(`EXPLAIN ${h.dax.compile(Q).sql}`);
  assert.equal(h.dax.isDax(Q), true);
  assert.equal(h.dax.isDax('SELECT 1'), false);
  const s = h.dax.compileStatement('SELECT n FROM (SELECT Color, AGG(Orders) AS n FROM model GROUP BY ALL)');
  assert.equal(typeof s.sql, 'string');
  assert.ok(Array.isArray(s.relations));
});

test('explicit projection names are independent of the source column lineage', async () => {
  const q = 'EVALUATE SELECTCOLUMNS(Product, "Y", Product[Color], "Color", Product[Color], Product[ProductKey])';
  const names = ['[Y]', '[Color]', 'Product[ProductKey]'];
  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const c = createCompiler(model(), { dialect, columnNames: 'dax' });
    const { sql, columns } = c.compile(q);
    assert.deepEqual(columns.map(x => x.name), names);
    assert.equal(columns[0].lineage, "'Product'[Color]");
    assert.equal(columns[0].dax, '[Y]');
    if (dialect === 'duckdb') assert.deepEqual((await h.con.runAndReadAll(sql)).columnNames(), names);
  }
  assert.deepEqual(h.dax.compile(q).columns.map(x => x.name), ['Y', 'Color', 'ProductKey']);
  const c = createCompiler(model(), { columnNames: 'dax' });
  const defined = 'DEFINE TABLE T = DATATABLE("X", INTEGER, {{1}}) EVALUATE SELECTCOLUMNS(T,"Y",T[X])';
  assert.deepEqual(await h.sql(c.compile(defined).sql), [{ '[Y]': 1 }]);
  const projected = 'SELECTCOLUMNS(Product, "Y", Product[Color])';
  for (const f of ['GROUPBY', 'SUMMARIZE']) {
    const { columns } = c.compile(`EVALUATE ${f}(${projected}, [Y])`);
    assert.equal(columns[0].name, '[Y]');
    assert.equal(columns[0].lineage, "'Product'[Color]");
  }
  assert.equal(c.compile(`EVALUATE TREATAS(${projected}, Product[Color])`).columns[0].name, 'Product[Color]');
});

test('every built-in dialect compiles to one SELECT with the same columns', () => {
  const duck = createCompiler(model()).compile(Q).columns.map(c => [c.name, c.type]);
  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const { sql, columns } = createCompiler(model(), { dialect }).compile(Q);
    assert.equal(typeof sql, 'string', dialect);
    assert.deepEqual(columns.map(c => [c.name, c.type]), duck, dialect);
  }
});

test('orphanCheck and trailingSpacesCheck: one row, one boolean per entry, in its order', async () => {
  const o = h.dax.orphanCheck();
  assert.ok(o.rels.length > 0);
  for (const r of o.rels) { assert.equal(typeof r.key, 'string'); assert.equal(typeof r.many.table, 'string'); assert.equal(typeof r.one.table, 'string'); }
  const [row] = await h.sql(o.sql);
  assert.equal(Object.values(row).length, o.rels.length);
  for (const x of Object.values(row)) assert.equal(typeof x, 'boolean');
  const t = h.dax.trailingSpacesCheck();
  for (const c of t.columns) { assert.equal(typeof c.key, 'string'); assert.equal(typeof c.table, 'string'); }
  const [row2] = await h.sql(t.sql);
  assert.equal(Object.values(row2).length, t.columns.length);
  for (const x of Object.values(row2)) assert.equal(typeof x, 'boolean');
});

test('the option callbacks receive what the contract says', () => {
  const seen = { tables: [], rels: [], cols: [] };
  const c = createCompiler(model(), {
    tableSource: t => { seen.tables.push(t); return `"${t.name}"`; },
    orphans: r => { seen.rels.push(r); return undefined; },
    trailingSpaces: col => { seen.cols.push(col); return undefined; },
  });
  // (orphans is asked where a relationship's keys decide a plan, not whether a table has its blank
  // row: under Direct Lake that is the relationships' own integrity flag.)
  for (const q of [Q, 'EVALUATE ROW("n", COUNTROWS(VALUES(Product[Color])))']) c.compile(q);
  for (const t of seen.tables) assert.equal(typeof t.name, 'string');
  for (const r of seen.rels) for (const k of ['key', 'name']) assert.equal(typeof r[k], 'string');
  for (const r of seen.rels) for (const s of ['many', 'one']) { assert.equal(typeof r[s].table, 'string'); assert.equal(typeof r[s].column, 'string'); }
  for (const c of seen.cols) for (const k of ['key', 'table', 'column']) assert.equal(typeof c[k], 'string');
  assert.ok(seen.tables.length && seen.cols.length);
});

test('describe() and dimensionsOf(): the model as a host lists it', () => {
  const c = createCompiler(model());
  const d = c.describe();
  const sales = d.tables.find(t => t.name === 'Sales');
  assert.equal(typeof sales.hidden, 'boolean');
  assert.deepEqual(Object.keys(sales).sort(), ['aiContext', 'autoDate', 'columns', 'description', 'hidden', 'name']);
  for (const col of sales.columns) {
    assert.deepEqual(Object.keys(col).sort(), ['aiContext', 'calculated', 'description', 'displayFolder', 'expression', 'formatString', 'hidden', 'name', 'nullable', 'type', 'unique']);
  }
  const m = d.measures.find(x => x.name === 'Sales Amount');
  assert.deepEqual(m, { name: 'Sales Amount', table: 'Sales', expression: 'SUM(Sales[Amount])', formatString: null, type: 'decimal', hidden: false, description: null, aiContext: null, displayFolder: null });
  // Relationships, with their cardinality and direction (#43 of a client: not all many-to-one).
  for (const r of d.relationships) assert.deepEqual(Object.keys(r).sort(), ['active', 'crossFilter', 'from', 'fromCardinality', 'name', 'to', 'toCardinality']);
  assert.ok(d.relationships.some(r => r.from.table === 'Sales' && r.to.table === 'Product' && r.fromCardinality === 'many' && r.toCardinality === 'one'));
  // What a model's user sees, from the TMSL: hidden, description, format string, display folder; an
  // auto date/time table; a one-to-one relationship filtering both ways.
  const shown = createCompiler(tmslToModel({ model: { tables: [
    { name: 'T', description: 'the facts', columns: [
      { name: 'k', dataType: 'int64', sourceColumn: 'k', isHidden: true, description: 'key', displayFolder: 'Keys', formatString: '0' },
      { name: 'd', dataType: 'dateTime', sourceColumn: 'd' }],
      measures: [{ name: 'N', expression: 'COUNTROWS(T)', isHidden: true, description: 'rows', displayFolder: 'Counts', formatString: '#,0' }] },
    { name: 'U', columns: [{ name: 'k', dataType: 'int64', sourceColumn: 'k' }] },
    { name: 'LocalDateTable_0f3a1c2e-1111-2222-3333-444455556666', columns: [{ name: 'Date', dataType: 'dateTime', sourceColumn: 'Date' }] },
  ], relationships: [{ name: 'r', fromTable: 'T', fromColumn: 'k', toTable: 'U', toColumn: 'k', fromCardinality: 'one', crossFilteringBehavior: 'bothDirections', isActive: false }] } })).describe();
  assert.deepEqual(shown.tables[0].columns[0], { name: 'k', type: 'int', calculated: false, expression: null, nullable: true, unique: true, hidden: true, description: 'key', aiContext: null, formatString: '0', displayFolder: 'Keys' });
  assert.equal(shown.tables[0].description, 'the facts');
  assert.deepEqual(shown.tables.map(t => t.autoDate), [false, false, true]);
  assert.deepEqual(shown.measures[0], { name: 'N', table: 'T', expression: 'COUNTROWS(T)', formatString: '#,0', type: 'int', hidden: true, description: 'rows', aiContext: null, displayFolder: 'Counts' });
  assert.deepEqual(shown.relationships, [{ name: 'r', from: { table: 'T', column: 'k' }, to: { table: 'U', column: 'k' }, fromCardinality: 'one', toCardinality: 'one', crossFilter: 'both', active: false }]);
  // A measure's type is compile's for it alone.
  for (const x of d.measures) assert.equal(x.type, (() => { try { return c.compile(`EVALUATE ROW("v", [${x.name}])`).columns[0].type; } catch { return 'variant'; } })(), x.name);
  const dims = c.dimensionsOf('Sales Amount').map(t => t.name);
  assert.ok(dims.includes('Product') && dims.includes('Sales'), dims.join());
  assert.throws(() => c.dimensionsOf('No Such Measure'), e => e.code === 'SEMANTIC');
});

test('the files a client loads are static ESM with relative imports only (QuickJS and the browser)', () => {
  const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  const walk = d => readdirSync(d).flatMap(f => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.js') ? [p] : []; });
  const files = [...walk(join(root, 'src')), ...['tmsl', 'tmdl', 'ossie', 'ossie-sql', 'model'].map(f => join(root, 'formats', `${f}.js`))];
  for (const f of files) {
    const text = readFileSync(f, 'utf8');
    for (const [, spec] of text.matchAll(/(?:^|\n)\s*(?:import|export)\b[^'"\n;]*?from\s*['"]([^'"]+)['"]/g)) assert.match(spec, /^\.\.?\//, `${f}: ${spec}`);
    assert.doesNotMatch(text, /\bimport\s*\(/, `${f}: a dynamic import`);
    assert.doesNotMatch(text, /\brequire\s*\(/, `${f}: require`);
  }
});

// Both data checks in one statement, read back as plain facts (#15), which the facts option takes.
test('factsCheck(): one statement, read as plain facts that facts takes, answering as both checks do', async () => {
  const c = createCompiler(model());
  const f = c.factsCheck();
  const [row] = await h.sql(f.sql);
  const facts = f.read(row);
  // As the two checks apart.
  const o = c.orphanCheck(), t = c.trailingSpacesCheck();
  const [ro] = await h.sql(o.sql), [rt] = await h.sql(t.sql);
  o.rels.forEach((r, i) => assert.equal(facts.orphans[r.key], Object.values(ro)[i], r.key));
  t.columns.forEach((x, i) => assert.equal(facts.trailingSpaces[x.key] === true, Object.values(rt)[i], x.key));
  // An array, or text booleans, read the same; a value of neither kind is no answer.
  assert.deepEqual(f.read(Object.values(row)), facts);
  assert.deepEqual(f.read(Object.values(row).map(v => String(v).toUpperCase())), facts);
  assert.deepEqual(f.read(Object.values(row).map(() => null)), { orphans: {}, trailingSpaces: {} });
  assert.throws(() => f.read([true]), e => e.code === 'INPUT');
  assert.throws(() => f.read('true'), e => e.code === 'INPUT');
  // The tables each answer reads.
  for (const r of o.rels) assert.deepEqual(f.tables.orphans[r.key], [...new Set([r.many.table, r.one.table])]);
  for (const x of t.columns) assert.deepEqual(f.tables.trailingSpaces[x.key], [x.table]);
  // facts in place of the two functions: the same answers (the blank row is the relationships'
  // integrity flags' under Direct Lake, no test of the keys).
  const q = 'EVALUATE ROW("n", COUNTROWS(VALUES(Category[Category])), "s", [Sales Amount])';
  const withFacts = createCompiler(model(), { facts: JSON.parse(JSON.stringify(facts)) }).compile(q).sql;
  assert.deepEqual(await h.sql(withFacts), await h.sql(c.compile(q).sql));
  inputError(() => createCompiler(model(), { facts, orphans: () => undefined }));
  inputError(() => createCompiler(model(), { facts: { orphans: { k: 'yes' } } }));
  inputError(() => createCompiler(model(), { facts: { other: {} } }));
});

// Only the tables a host vouches for (#32): the facts that read nothing else, checked and read.
test('factsCheck({ tables }): only the facts that read nothing but those tables', async () => {
  const c = createCompiler(model());
  const all = c.factsCheck(), [allRow] = await h.sql(all.sql), every = all.read(allRow);
  const tables = ['product', 'Category', 'Sales'];
  const f = c.factsCheck({ tables });
  const vouched = ts => ts.every(t => tables.some(n => n.toLowerCase() === t.toLowerCase()));
  // Exactly the facts of those tables: the same keys and tables as the whole check's, filtered.
  for (const kind of ['orphans', 'trailingSpaces']) {
    const want = Object.entries(all.tables[kind]).filter(([, ts]) => vouched(ts));
    assert.ok(want.length && want.length < Object.keys(all.tables[kind]).length, kind);
    assert.deepEqual(Object.entries(f.tables[kind]), want, kind);
  }
  // Its answers are the whole check's for those facts.
  const [row] = await h.sql(f.sql);
  const facts = f.read(row);
  assert.deepEqual(Object.keys(facts.orphans), Object.keys(f.tables.orphans));
  for (const [k, v] of Object.entries(facts.orphans)) assert.equal(v, every.orphans[k], k);
  for (const k of Object.keys(f.tables.trailingSpaces)) assert.equal(facts.trailingSpaces[k] === true, every.trailingSpaces[k] === true, k);
  // None vouched for: nothing to run.
  const none = c.factsCheck({ tables: [] });
  assert.equal(none.sql, null);
  assert.deepEqual(none.read([]), { orphans: {}, trailingSpaces: {} });
  // Not given: every fact, as before; a name the model lacks, or another option: INPUT.
  assert.equal(c.factsCheck({}).sql, all.sql);
  inputError(() => c.factsCheck({ tables: ['Nope'] }));
  inputError(() => c.factsCheck({ tables: 'Sales' }));
  inputError(() => c.factsCheck({ other: 1 }));
});

// A host places only some tables (#22): tableSource's undefined or null is the default relation.
test('tableSource: undefined or null leaves a table to the default, the same SQL as without it', () => {
  const plain = createCompiler(model()).compile(Q).sql;
  for (const none of [undefined, null]) assert.equal(createCompiler(model(), { tableSource: () => none }).compile(Q).sql, plain);
  const some = createCompiler(model(), { tableSource: t => (t.name === 'Sales' ? '(SELECT * FROM pinned_sales)' : undefined) }).compile(Q).sql;
  assert.equal(some, plain.replace('"Sales"', '(SELECT * FROM pinned_sales)'));
  inputError(() => createCompiler(model(), { tableSource: () => 42 }).compile(Q));
});

// The default relation handed to the host (#31), to qualify: a view's tables in another database.
test('tableSource: the default relation is its second argument, for the host to qualify', () => {
  const plain = createCompiler(model()).compile(Q).sql;
  const seen = [];
  const sql = createCompiler(model(), { tableSource: (t, fallback) => { seen.push([t.name, fallback]); return `"shop".${fallback}`; } }).compile(Q).sql;
  assert.ok(seen.length && seen.every(([name, f]) => f === `"${name}"`), JSON.stringify(seen));
  assert.equal(sql, plain.replaceAll(/FROM "(\w+)"/g, 'FROM "shop"."$1"'));
  // With a schema, a path: each name its own.
  const bim = { model: { tables: [{ name: 'S', columns: [{ name: 'a', dataType: 'int64', sourceColumn: 'a' }],
    partitions: [{ name: 'S', source: { type: 'entity', entityName: 'S t', schemaName: 'lh.dbo' } }] }] } };
  let got;
  createCompiler(tmslToModel(bim), { tableSource: (t, f) => { got = f; } }).compile('EVALUATE S');
  assert.equal(got, '"lh"."dbo"."S t"');
});

// A SQL name's parts, as dax-sql reads one (a view's, a model's): split at the dots outside
// "quotes", each unquoted.
test('nameParts: a dotted SQL name as its names', async () => {
  const { nameParts } = await import('../src/index.js');
  assert.deepEqual(nameParts('ws.model'), ['ws', 'model']);
  assert.deepEqual(nameParts('"Sales WS"."my.model"'), ['Sales WS', 'my.model']);
  assert.deepEqual(nameParts('"a""b".c'), ['a"b', 'c']);
  assert.deepEqual(nameParts(['x', 'y']), ['x', 'y']);
});

// The model's own name, description and aiContext (#37, dax-sql-duckdb#26), from TMSL, TMDL and Ossie alike.
test('describe(): the model\'s name, description and aiContext, whatever its format', async () => {
  const { tmslToTmdl, tmdlToModel } = await import('../formats/tmdl.js');
  const { tmslToOssie, ossieToModel } = await import('../formats/ossie.js');
  const bim = { name: 'nem', model: { description: 'the market', tables: [{ name: 'T', columns: [{ name: 'a', dataType: 'int64', sourceColumn: 'a' }],
    partitions: [{ name: 'T', source: { type: 'entity', entityName: 't', schemaName: 'dbo' } }] }] } };
  for (const [what, m] of [['TMSL', tmslToModel(bim)], ['TMDL', tmdlToModel(tmslToTmdl(bim))], ['Ossie', ossieToModel(tmslToOssie(bim, 'nem'))]]) {
    const d = createCompiler(m).describe();
    assert.equal(d.name, 'nem', what);
    assert.equal(d.description, 'the market', what);
    assert.equal(d.aiContext, null, what);
  }
  const none = createCompiler(tmslToModel({ model: { tables: bim.model.tables } })).describe();
  assert.equal(none.name, null);
  assert.equal(none.description, null);
  assert.equal(none.aiContext, null);

  // Model, dataset, field and metric aiContext (object and string) are preserved and cloned on describe().
  const ctx = { instructions: 'Line 1\nLine 2', examples: ['SELECT 1;', 'SELECT 2;'], synonyms: ['vol'], extra: { flag: true } };
  const baseOssie = tmslToOssie(bim, 'nem');
  baseOssie.datasets[0].ai_context = { synonyms: ['table_syn'] };
  baseOssie.datasets[0].fields[0].ai_context = { synonyms: ['col_syn'] };
  baseOssie.datasets[0].metrics = [{ name: 'M', expression: { sql: 'SUM(a)' }, ai_context: 'Metric note' }];
  const cObj = createCompiler(ossieToModel({ ...baseOssie, ai_context: ctx }));
  const dObj = cObj.describe();
  assert.deepEqual(dObj.aiContext, ctx);
  assert.deepEqual(dObj.tables[0].aiContext, { synonyms: ['table_syn'] });
  assert.deepEqual(dObj.tables[0].columns[0].aiContext, { synonyms: ['col_syn'] });
  assert.equal(dObj.measures[0].aiContext, 'Metric note');
  dObj.aiContext.examples.push('mutated');
  dObj.tables[0].columns[0].aiContext.synonyms.push('mutated');
  assert.deepEqual(cObj.describe().aiContext, ctx, 'describe() returns a cloned model aiContext');
  assert.deepEqual(cObj.describe().tables[0].columns[0].aiContext, { synonyms: ['col_syn'] }, 'describe() returns a cloned column aiContext');

  const cStr = createCompiler(ossieToModel({ ...tmslToOssie(bim, 'nem'), ai_context: 'Plain guidance' }));
  assert.equal(cStr.describe().aiContext, 'Plain guidance');
});

// Mutable setFacts() and scoped orphanCheck({ only }) (#42): lazy orphan discovery without rebuilding Model.
test('setFacts() and orphanCheck({ only }): update facts in place matching createCompiler byte-for-byte (#42)', () => {
  const m = model();
  const c = createCompiler(m);
  const all = c.orphanCheck();
  assert.ok(all.rels.length >= 2);
  const firstKey = all.rels[0].key;
  const scoped = c.orphanCheck({ only: [firstKey] });
  assert.deepEqual(scoped.rels.map(r => r.key), [firstKey]);
  inputError(() => c.orphanCheck({ only: ['no|such|rel'] }));
  inputError(() => c.setFacts(null));
  inputError(() => c.setFacts({ bad: {} }));

  const q = `EVALUATE SUMMARIZECOLUMNS(Product[ProductKey], "s", [Sales Amount])`;
  const before = c.compile(q).sql;
  const orphans = Object.fromEntries(all.rels.map(r => [r.key, false]));
  c.setFacts({ orphans });
  const after = c.compile(q).sql;
  const fresh = createCompiler(m, { orphans: r => orphans[r.key] }).compile(q).sql;
  assert.equal(after, fresh, 'setFacts matches fresh createCompiler(model, { orphans }) byte-for-byte');
  assert.notEqual(after, before, 'orphans=false drops key-only dimension join');
  assert.doesNotMatch(after, /"Product"/);
  // Incremental merge: setting trailingSpaces preserves previously merged orphans.
  const qColor = `EVALUATE SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount])`;
  c.setFacts({ trailingSpaces: { 'Product|Color': true } });
  const withTrim = c.compile(qColor).sql;
  const freshBoth = createCompiler(m, { orphans: r => orphans[r.key], trailingSpaces: col => col.key === 'Product|Color' }).compile(qColor).sql;
  assert.equal(withTrim, freshBoth);
});

test('setFacts() with roles: a role filter is compiled with the new facts', () => {
  const m = tmslToModel({ ...bim, model: { ...bim.model, roles: [{ name: 'R', modelPermission: 'read', tablePermissions: [{ name: 'Product', filterExpression: 'COUNTROWS(TOPN(1, Product, Product[Color])) = 1' }] }] } });
  const facts = { orphans: {}, trailingSpaces: { 'Product|Color': true } }, q = 'EVALUATE ROW("s", [Sales Amount])';
  const c = createCompiler(m, { roles: ['R'] });
  c.compile(q);
  c.setFacts(facts);
  const { sql } = c.compile(q);
  assert.match(sql, /error\(/, 'sorting a text past the limit is Power BI\'s error');
  assert.equal(sql, createCompiler(m, { roles: ['R'], facts }).compile(q).sql);
});

test('a dialect that extends DuckDB under a name of its own keeps its functions', () => {
  class Named extends DuckDBDialect { name = 'mine'; }
  const q = 'EVALUATE ROW("j", TOJSON(VALUES(Product[Color])))';
  assert.equal(createCompiler(model(), { dialect: new Named() }).compile(q).sql, createCompiler(model()).compile(q).sql);
});

// Optional tableRows cardinality hint (#44): skips counterproductive pre-aggregation when near fact grain.
test('tableRows: skips belowJoins pre-aggregation when FK dimension grain approaches fact rows (#44)', async () => {
  const m = model();
  const q = `EVALUATE SUMMARIZECOLUMNS(Customer[City], "s", [Sales Amount])`;
  const plain = createCompiler(m).compile(q).sql;
  const smallDim = createCompiler(m, { tableRows: t => (t.name === 'Sales' ? 1_000_000 : 100) }).compile(q).sql;
  const largeDim = createCompiler(m, { tableRows: t => (t.name === 'Sales' ? 1000 : 900) }).compile(q).sql;
  assert.equal(smallDim, plain, 'small dimension keeps belowJoins pre-aggregation');
  assert.notEqual(largeDim, plain, 'near-fact-grain dimension skips belowJoins pre-aggregation');
  assert.equal((plain.match(/\bGROUP BY\b/g) ?? []).length, 2);
  assert.equal((largeDim.match(/\bGROUP BY\b/g) ?? []).length, 1);
  inputError(() => createCompiler(m, { tableRows: 42 }));
});

// DuckDB dialect (#45): inline short non-volatile expressions instead of [body FOR x IN [v]][1] list bindings,
// while preserving list bindings for volatile expressions like RAND().
test('DuckDB dialect: inlines non-volatile short expressions and keeps list bindings for volatile ones (#45)', () => {
  const c = createCompiler(model());
  const cy = c.compile('EVALUATE ROW("a", FIXED(12.34567, 4), "b", LEN(TRIM(" hello ")), "d", DATEVALUE("2024-03-05"))').sql;
  assert.doesNotMatch(cy, /\bFOR dax_(c|l|d) IN \[/);
  const vol = c.compile('EVALUATE ROW("r", LEN(FORMAT(RAND(), "0.00")))').sql;
  assert.match(vol, /\bFOR dax_l IN \[/);
  // Both plan options produce compile's SQL.
  const direct = c.compile(Q).sql;
  for (const o of [{ correlated: true }, { unnest: true }]) assert.equal(c.planSql(Q, o).sql, direct, JSON.stringify(o));
});

// Optional 2-stage key probe protocol (#43): callers omitting probes get identical single-shot SQL;
// passing { probes } discovers closed selective key probes and rewrites exact/empty/range filters.
test('probes: opt-in 2-stage key pruning for slicer, TREATAS cache hit, empty, range, and skip (#43)', async () => {
  const slicer = `EVALUATE SUMMARIZECOLUMNS(Product[Color], FILTER(VALUES(Customer[City]), Customer[City] IN {"Paris", "Berlin"}), "s", [Sales Amount])`;
  const treatas = `EVALUATE SUMMARIZECOLUMNS(Product[Color], TREATAS({"Paris", "Berlin"}, Customer[City]), "s", [Sales Amount])`;
  const emptyQ = `EVALUATE SUMMARIZECOLUMNS(Product[Color], FILTER(VALUES(Customer[City]), Customer[City] = "NoSuchCity"), "s", [Sales Amount])`;

  // Callers omitting probes get no probes field and single-shot SQL.
  const single = h.dax.compile(slicer);
  assert.equal(single.probes, undefined);
  assert.match(single.sql, /"Customer"/);

  // Stage 1 discovers the CustomerKey probe; Stage 2 inlines IN (...) and drops the Customer scan.
  const cache = new Map();
  const s1 = h.dax.compile(slicer, { probes: cache });
  assert.equal(s1.probes.length, 1);
  assert.equal(s1.probes[0].kind, 'keys');
  assert.equal(s1.probes[0].type, 'int');
  const rows = await h.sql(s1.probes[0].sql);
  cache.set(s1.probes[0].key, rows.map(r => Object.values(r)[0]));

  const s2 = h.dax.compile(slicer, { probes: cache });
  assert.deepEqual(s2.probes, []);
  assert.doesNotMatch(s2.sql, /"Customer"/);
  assert.match(s2.sql, /\bIN \(/);
  assert.deepEqual(sorted(await h.sql(s2.sql)), sorted(await h.sql(single.sql)));

  // TREATAS with the same filter shares the exact same probe key (cache hit).
  const t2 = h.dax.compile(treatas, { probes: cache });
  assert.deepEqual(t2.probes, []);
  assert.doesNotMatch(t2.sql, /"Customer"/);
  assert.deepEqual(sorted(await h.sql(t2.sql)), sorted(await h.sql(h.dax.compile(treatas).sql)));

  // Empty key list short-circuits the semi-join to FALSE without scanning Customer.
  const e1 = h.dax.compile(emptyQ, { probes: cache });
  assert.equal(e1.probes.length, 1);
  cache.set(e1.probes[0].key, []);
  const e2 = h.dax.compile(emptyQ, { probes: cache });
  assert.deepEqual(e2.probes, []);
  assert.doesNotMatch(e2.sql, /"Customer"/);
  assert.deepEqual(await h.sql(e2.sql), []);

  // Over maxKeys: numeric keys emit >= min AND <= max while keeping the EXISTS; { skip: true } leaves untouched.
  const ranged = h.dax.compile(slicer, { probes: cache, maxKeys: 1 });
  assert.match(ranged.sql, />=/);
  assert.match(ranged.sql, /<=/);
  assert.match(ranged.sql, /"Customer"/);
  assert.deepEqual(sorted(await h.sql(ranged.sql)), sorted(await h.sql(single.sql)));

  const skipped = h.dax.compile(slicer, { probes: { [s1.probes[0].key]: { skip: true } } });
  assert.deepEqual(skipped.probes, []);
  assert.equal(skipped.sql, single.sql);

  // compileStatement also accepts { probes } and drops Customer on stage 2; all 4 dialects compile probes.
  const stmtSql = `SELECT "Product"."Color" AS c, AGG("Sales Amount") AS s FROM model WHERE "Customer"."City" = 'Paris' GROUP BY ALL`;
  const stCache = new Map();
  const st1 = h.dax.compileStatement(stmtSql, 'model', { probes: stCache });
  assert.equal(st1.probes.length, 1);
  stCache.set(st1.probes[0].key, (await h.sql(st1.probes[0].sql)).map(r => Object.values(r)[0]));
  const st2 = h.dax.compileStatement(stmtSql, 'model', { probes: stCache });
  assert.deepEqual(st2.probes, []);
  assert.doesNotMatch(st2.sql, /"Customer"/);
  assert.deepEqual(sorted(await h.sql(st2.sql)), sorted(await h.sql(h.dax.compileStatement(stmtSql).sql)));

  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const dc = createCompiler(model(), { dialect });
    const d1 = dc.compile(slicer, { probes: new Map() });
    assert.equal(d1.probes.length, 1, dialect);
    const d2 = dc.compile(slicer, { probes: { [d1.probes[0].key]: [1, 3, 4] } });
    assert.deepEqual(d2.probes, [], dialect);
    assert.doesNotMatch(d2.sql, /"Customer"|\[Customer\]|`Customer`/, dialect);
  }
  inputError(() => h.dax.compile(slicer, { probes: 'bad' }));
  inputError(() => h.dax.compile(slicer, { probes: new Map(), maxKeys: 0 }));
});


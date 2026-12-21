// Semantic views (src/views.js): the statements that make, drop and list them, each answer run
// on DuckDB over the contoso fixture.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { harness, sorted } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';
import { createViews, DaxError } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { ossieToModel } from '../formats/ossie.js';

let h, views;
before(async () => {
  h = await harness(bim, setup);
  views = createViews();
  assert.equal(views.define('contoso', tmslToModel(bim), { path: 'contoso/model.bim' }), 'created');
});

// The one statement a text holds, run.
async function run(text) {
  const out = views.rewrite(text);
  assert.ok(out && out.length === 1 && out[0].sql, `${text} is one query`);
  return h.sql(out[0].sql);
}

test('defining: a name once, unless replaced', () => {
  assert.throws(() => views.define('Contoso', tmslToModel(bim)), e => e instanceof DaxError && e.code === 'CATALOG' && /already exists/.test(e.message));
  assert.equal(views.define('contoso', tmslToModel(bim), { path: 'contoso/model.bim', mode: 'if_not_exists' }), 'exists');
  assert.equal(views.define('contoso', tmslToModel(bim), { path: 'contoso/model.bim', mode: 'replace' }), 'created');
  assert.equal(views.list().length, 1);
});

test('CREATE and DROP are reported to the host, which stores the view', () => {
  assert.deepEqual(views.rewrite(`CREATE OR REPLACE SEMANTIC VIEW s.sales FROM 'a/b.bim'`),
    [{ create: { db: null, schema: 's', name: 'sales', path: 'a/b.bim', mode: 'replace', exists: false } }]);
  assert.deepEqual(views.rewrite(`create semantic view if not exists sales from 'b.bim';`),
    [{ create: { db: null, schema: null, name: 'sales', path: 'b.bim', mode: 'if_not_exists', exists: false } }]);
  assert.deepEqual(views.rewrite('DROP SEMANTIC VIEW IF EXISTS nothing'), [{ drop: { name: 'nothing', ifExists: true, exists: false } }]);
  // The host carries a view statement out, and says whether a missing or present view is an error (#36).
  assert.equal(views.rewrite(`CREATE SEMANTIC VIEW contoso FROM 'x.bim'`)[0].create.exists, true);
  assert.deepEqual(views.rewrite('DROP SEMANTIC VIEW nothing'), [{ drop: { name: 'nothing', ifExists: false, exists: false } }]);
  assert.throws(() => views.drop('nothing'), e => e.code === 'CATALOG' && /does not exist/.test(e.message));
  // OR REPLACE and IF NOT EXISTS say opposite things (#34).
  assert.throws(() => views.rewrite(`CREATE OR REPLACE SEMANTIC VIEW IF NOT EXISTS v FROM 'x.bim'`), e => e.code === 'SYNTAX' && /cannot be combined with IF NOT EXISTS/.test(e.message));
  assert.throws(() => views.rewrite('CREATE SEMANTIC VIEW x FROM model.bim'), /expected a quoted path/);
  assert.throws(() => views.rewrite(`CREATE SEMANTIC VIEW x FROM 'a.bim' AND MORE`), /syntax error at or near "AND"/);
});

test('drop forgets a view', () => {
  const v = createViews();
  v.define('a', tmslToModel(bim));
  assert.equal(v.drop('A'), true);
  assert.equal(v.drop('a', { ifExists: true }), false);
  assert.throws(() => v.drop('a'), /does not exist/);
});

test('SHOW SEMANTIC VIEWS', async () => {
  assert.deepEqual(await run('SHOW SEMANTIC VIEWS'),
    [{ database_name: 'memory', schema_name: 'main', view_name: 'contoso', path: 'contoso/model.bim', tables_from: 'search path', comment: null, ai_context: null }]);
});

test('SHOW SEMANTIC METRICS: every measure, with its DAX and its type', async () => {
  const rows = await run('SHOW SEMANTIC METRICS IN contoso');
  assert.deepEqual(Object.keys(rows[0]), ['database_name', 'schema_name', 'view_name', 'table_name', 'name', 'data_type',
    'expression', 'format_string', 'hidden', 'comment', 'ai_context']);
  const orders = rows.find(r => r.name === 'Orders');
  assert.ok(orders, 'Orders is listed');
  assert.equal(orders.data_type, 'BIGINT');
  assert.ok(orders.expression, 'with its DAX');
  assert.equal(rows.length, tmslToModel(bim).tables.flatMap(t => t.measures ?? []).length);
});

test('SHOW SEMANTIC DIMENSIONS, and FOR METRIC: only what filters it', async () => {
  const all = await run('SHOW SEMANTIC DIMENSIONS IN contoso');
  const forOrders = await run('SHOW SEMANTIC DIMENSIONS IN contoso FOR METRIC Orders');
  assert.ok(forOrders.length > 0 && forOrders.length <= all.length);
  const reached = new Set(forOrders.map(r => r.table_name));
  assert.ok(reached.has('Product'), 'Sales reaches Product');
  assert.throws(() => views.rewrite('SHOW SEMANTIC DIMENSIONS IN contoso FOR METRIC Nope'), /has no metric Nope/);
});

test('DESCRIBE a view: its columns and its measures, as DESCRIBE lists a table', async () => {
  const rows = await run('DESCRIBE contoso');
  assert.deepEqual(Object.keys(rows[0]), ['column_name', 'column_type', 'null', 'key', 'default', 'extra']);
  assert.ok(rows.some(r => r.column_name === 'Product.Color' && r.extra === 'column'));
  assert.ok(rows.some(r => r.column_name === 'Orders' && r.extra === 'measure'));
  assert.equal(views.rewrite('DESCRIBE some_table'), null, 'any other DESCRIBE is the engine\'s');
});

test('the inspecting statements read as subqueries', async () => {
  const rows = await run(`SELECT name, data_type FROM (SHOW SEMANTIC METRICS IN contoso) WHERE name = 'Orders'`);
  assert.deepEqual(rows, [{ name: 'Orders', data_type: 'BIGINT' }]);
  const cols = await run(`SELECT count(*) AS n FROM (DESCRIBE contoso) WHERE extra = 'column'`);
  assert.ok(cols[0].n > 0);
});

test('a model query is compiled as compileStatement compiles it', async () => {
  const text = 'SELECT Color, AGG(Orders) AS o FROM contoso GROUP BY ALL';
  const [{ sql }] = views.rewrite(text);
  assert.equal(sql, views.get('contoso').compiler.compileStatement(text, 'contoso').sql);
  const direct = await h.run('EVALUATE SUMMARIZECOLUMNS(Product[Color], "o", [Orders])');
  assert.deepEqual(sorted((await h.sql(sql)).map(r => [r.Color, r.o])), sorted(direct.map(r => [r.Color, r.o])));
});

test('a text naming no view is left alone, statement by statement', () => {
  assert.equal(views.rewrite('SELECT 1; SELECT 2'), null);
  const out = views.rewrite(`SELECT 1; SHOW SEMANTIC VIEWS`);
  assert.equal(out.length, 2);
  assert.equal(out[0].sql, 'SELECT 1');
});

// Two models of one name in two workspaces are two views: each named in full as ws.model, and
// by its name alone only while that name is the one view's.
test('views of one name in two schemas: named in full, or in part while that is unique', async () => {
  const two = createViews();
  two.define('contoso', tmslToModel(bim), { schema: 'prod', path: 'p.bim' });
  assert.equal(two.get('contoso').sqlName, 'prod.contoso');
  const alone = await (async () => { const [{ sql }] = two.rewrite('SELECT Color, AGG(Orders) AS o FROM contoso GROUP BY ALL'); return h.sql(sql); })();
  two.define('contoso', tmslToModel(bim), { schema: 'Test WS', path: 't.bim' });
  assert.equal(two.list().length, 2);
  assert.equal(two.get('"Test WS".contoso').sqlName, '"Test WS".contoso');
  // In full, quoted or not, in any case; and in a subquery.
  for (const text of ['SELECT Color, AGG(Orders) AS o FROM prod.contoso GROUP BY ALL',
                      'SELECT Color, AGG(Orders) AS o FROM PROD.Contoso GROUP BY ALL',
                      'SELECT * FROM (SELECT Color, AGG(Orders) AS o FROM "Test WS".contoso GROUP BY ALL) t']) {
    const [{ sql }] = two.rewrite(text);
    assert.deepEqual(sorted((await h.sql(sql)).map(r => [r.Color, r.o])), sorted(alone.map(r => [r.Color, r.o])), text);
  }
  // In part, now that it fits two: an error naming both.
  assert.throws(() => two.rewrite('SELECT Color FROM contoso GROUP BY ALL'),
    e => e.code === 'CATALOG' && /ambiguous/.test(e.message) && /prod\.contoso/.test(e.message) && /"Test WS"\.contoso/.test(e.message));
  // SHOW / DESCRIBE / DROP by the full name.
  assert.ok((await h.sql(two.rewrite('SHOW SEMANTIC METRICS IN prod.contoso')[0].sql)).length > 0);
  assert.deepEqual(two.rewrite('DROP SEMANTIC VIEW prod.contoso'), [{ drop: { name: 'prod.contoso', ifExists: false, exists: true } }]);
  assert.equal(two.drop('prod.contoso'), true);
  assert.equal(two.get('contoso').sqlName, '"Test WS".contoso', 'the other is the only contoso now');
  // CREATE in a schema reports it, and one of that full name exists already.
  assert.equal(two.rewrite(`CREATE SEMANTIC VIEW "Test WS".contoso FROM 'x.bim'`)[0].create.exists, true);
});

test('fullNames: a statement reaches a view by its whole name and no other', async () => {
  const strict = createViews({ fullNames: true });
  strict.define('contoso', tmslToModel(bim), { db: 'semanticmodel', schema: 'prod', path: 'p.bim' });
  const query = name => `SELECT Color, AGG(Orders) AS o FROM ${name} GROUP BY ALL`;
  for (const name of ['semanticmodel.prod.contoso', 'SemanticModel.PROD.Contoso']) {
    const [{ sql }] = strict.rewrite(query(name));
    assert.ok((await h.sql(sql)).length > 0, name);
  }
  // Shorter is not this view's: nothing compiled, and left for the engine to answer.
  for (const name of ['contoso', 'prod.contoso', 'other.prod.contoso']) {
    assert.equal(strict.rewrite(query(name)), null, name);
    assert.equal(strict.rewrite(`DESCRIBE ${name}`), null, name);
    assert.throws(() => strict.rewrite(`SHOW SEMANTIC METRICS IN ${name}`), /does not exist/, name);
  }
  assert.ok((await h.sql(strict.rewrite('SHOW SEMANTIC METRICS IN semanticmodel.prod.contoso')[0].sql)).length > 0);
  // Two of a name are no longer ambiguous: neither is reached by it.
  strict.define('contoso', tmslToModel(bim), { db: 'semanticmodel', schema: 'dev', path: 'd.bim' });
  assert.equal(strict.rewrite(query('contoso')), null);
  // The host's own calls still take a part of the name.
  assert.equal(strict.get('prod.contoso').sqlName, 'prod.contoso');
});

test('the same schema and view name in two databases have independent lifecycles', () => {
  const v = createViews({ fullNames: true, db: 'east' });
  const model = tmslToModel(bim);
  v.define('sales', model, { schema: 'prod', path: 'east.bim' });
  const create = db => v.rewrite(`CREATE SEMANTIC VIEW ${db}.prod.sales FROM 'x.bim'`)[0].create;
  assert.equal(create('EAST').exists, true);
  assert.equal(create('west').exists, false);
  assert.equal(v.define('sales', model, { db: 'west', schema: 'prod', mode: 'if_not_exists' }), 'created');
  v.define('sales', model, { db: 'west', schema: 'prod', mode: 'replace', path: 'west.bim' });
  assert.throws(() => v.get('prod.sales'), /ambiguous.*east\.prod\.sales.*west\.prod\.sales/);
  const { refresh } = v.rewrite('REFRESH SEMANTIC VIEW prod.sales')[0];
  assert.equal(v.get(refresh.name).path, 'east.bim');
  const { drop } = v.rewrite('DROP SEMANTIC VIEW WEST.prod.sales')[0];
  assert.equal(v.get(drop.name).path, 'west.bim');
  v.drop(drop.name);
  assert.equal(create('west').exists, false);
  assert.equal(v.get('prod.sales').path, 'east.bim');
});

test('compileStatement takes a qualified model name, as text or as parts', () => {
  const c = views.get('contoso').compiler;
  const text = 'SELECT Color, AGG(Orders) AS o FROM ws.contoso GROUP BY ALL';
  assert.equal(c.compileStatement(text, 'ws.contoso').sql, c.compileStatement(text, ['ws', 'contoso']).sql);
  assert.notEqual(c.compileStatement(text, 'ws.contoso').sql, text);
  // Only the whole name is the model: a longer or shorter one is not.
  assert.equal(c.compileStatement('SELECT 1 FROM x.ws.contoso', 'ws.contoso').sql, 'SELECT 1 FROM x.ws.contoso');
});

test("two views in one statement: one's SQL is not read again for the other's name (a view named like a table it reads)", async () => {
  const v2 = createViews();
  v2.define('contoso', tmslToModel(bim));
  // A view named Sales, over a model of Category alone: contoso's SQL reads "Sales".
  const cats = { model: { tables: [{ name: 'Category', columns: [{ name: 'Category', dataType: 'string', sourceColumn: 'Category' }],
    measures: [{ name: 'Cats', expression: 'COUNTROWS(Category)' }], partitions: [{ name: 'p', source: { type: 'entity', entityName: 'Category' } }] }] } };
  v2.define('Sales', tmslToModel(cats));
  const [{ sql }] = v2.rewrite('SELECT a.Color, a.o, b.n FROM (SELECT Color, AGG(Orders) AS o FROM contoso GROUP BY ALL) AS a CROSS JOIN (SELECT AGG(Cats) AS n FROM Sales) AS b');
  const rows = await h.sql(sql);
  // (n is the Sales view's: its Category has no relationship, so no blank row, 3 rows.)
  const direct = await h.run('EVALUATE SUMMARIZECOLUMNS(Product[Color], "o", [Orders])');
  assert.deepEqual(sorted(rows.map(r => [r.Color, r.o, r.n])), sorted(direct.map(r => [r.Color, r.o, 3])));
});

// The DuckDB extension's needs of the views (#16-#19), and names with the schema main written.
test('a host\'s own SHOW SEMANTIC VIEWS columns, given at define and annotated after (#16)', async () => {
  const v = createViews({ viewColumns: [['data_as_of', 'VARCHAR'], ['pinned', 'BIGINT']] });
  v.define('contoso', tmslToModel(bim), { path: 'c.bim', columns: { data_as_of: 'current data' } });
  v.annotate('contoso', { pinned: 15 });
  const [{ sql }] = v.rewrite('SHOW SEMANTIC VIEWS');
  assert.deepEqual(await h.sql(sql), [{ database_name: 'memory', schema_name: 'main', view_name: 'contoso', path: 'c.bim', tables_from: 'search path', comment: null, ai_context: null, data_as_of: 'current data', pinned: 15 }]);
  const [nested] = v.rewrite('SELECT data_as_of, pinned FROM (SHOW SEMANTIC VIEWS)');
  assert.deepEqual(await h.sql(nested.sql), [{ data_as_of: 'current data', pinned: 15 }]);
  v.annotate('contoso', { data_as_of: null });
  assert.deepEqual((await h.sql(v.rewrite('SELECT data_as_of FROM (SHOW SEMANTIC VIEWS)')[0].sql))[0], { data_as_of: null });
  assert.throws(() => v.annotate('contoso', { other: 1 }), e => e.code === 'INPUT');
  assert.throws(() => v.define('x', tmslToModel(bim), { columns: { data_as_of: {} } }), e => e.code === 'INPUT');
});

test('DESCRIBE | DESC SEMANTIC VIEW extends plain DESCRIBE and gives usable SQL references', async () => {
  const want = await run('DESCRIBE contoso');
  const all = await run('DESCRIBE SEMANTIC VIEW contoso');
  assert.deepEqual(all.filter(r => r.extra === 'view').map(r => r.sql_reference), ['"contoso"']);
  assert.deepEqual(await run(`SELECT column_name, column_type, "null", "key", "default", extra
    FROM (DESC SEMANTIC VIEW main.contoso) WHERE extra <> 'view'`), want);
  const full = await run('DESC SEMANTIC VIEW memory.main.contoso');
  const ref = name => full.find(r => r.column_name === name).sql_reference;
  assert.equal(ref('contoso'), '"memory"."main"."contoso"');
  assert.equal(ref('Product.ProductKey'), '"Product"."ProductKey"');
  assert.equal(ref('Sales Amount'), 'AGG("Sales Amount")');
  assert.deepEqual(sorted(await run(`SELECT ${ref('Product.ProductKey')}, ${ref('Orders')} AS n FROM ${ref('contoso')} GROUP BY ALL`)),
    sorted(await run('SELECT Product.ProductKey, AGG(Orders) AS n FROM contoso GROUP BY ALL')));
  assert.throws(() => views.rewrite('DESCRIBE SEMANTIC VIEW nothing_here'), e => e.code === 'CATALOG' && /semantic view nothing_here does not exist/.test(e.message));
});

test('semantic references quote keywords and embedded quotes and resolve hidden case-insensitive collisions', async () => {
  const v = createViews();
  v.define('Odd "Alias"', tmslToModel({ model: { tables: [
    { name: 'Order Lines', columns: [
      { name: 'Key', dataType: 'int64', sourceColumn: 'k' },
      { name: 'select', dataType: 'string', sourceColumn: 's' },
    ], measures: [{ name: 'Count "all"', expression: "COUNTROWS('Order Lines')" }] },
    { name: 'Other', isHidden: true, columns: [{ name: 'KEY', dataType: 'int64', sourceColumn: 'k' }] },
  ] } }));
  const rows = await h.sql(v.rewrite('DESCRIBE SEMANTIC VIEW "Odd ""Alias"""')[0].sql);
  assert.deepEqual(rows.map(r => [r.sql_reference, r.hidden]), [
    ['"Odd ""Alias"""', null], ['"Order Lines"."Key"', false], ['"select"', false], ['"Other"."KEY"', true],
    ['AGG("Count ""all""")', false],
  ]);
});

test('a view kept with its error when its model does not read (restore, #18)', () => {
  const v = createViews();
  assert.equal(v.define('nem', null, { path: 'nem.yaml', mode: 'restore', error: 'it has no datasets' }), 'created');
  assert.equal(v.define('bad', 'not a model', { path: 'bad.bim', mode: 'restore' }), 'created', 'a model that does not read');
  assert.match(v.rewrite('SHOW SEMANTIC VIEWS')[0].sql, /'nem', 'nem\.yaml'/);
  for (const s of ['SELECT AGG(Orders) FROM nem', 'SHOW SEMANTIC METRICS IN nem', 'SHOW SEMANTIC DIMENSIONS IN nem', 'DESCRIBE nem', 'DESCRIBE SEMANTIC VIEW nem']) {
    assert.throws(() => v.rewrite(s), e => e.code === 'INPUT' && /^semantic view nem: it has no datasets$/.test(e.message), s);
  }
  assert.throws(() => v.rewrite('SELECT * FROM bad'), e => e.code === 'INPUT' && /^semantic view bad: /.test(e.message));
  // Replaced, or dropped, as any view.
  assert.equal(v.define('nem', tmslToModel(bim), { mode: 'replace' }), 'created');
  assert.ok(v.rewrite('SHOW SEMANTIC METRICS IN nem')[0].sql);
  assert.equal(v.drop('bad'), true);
  assert.throws(() => v.define('x', null, { error: 'why' }), e => e.code === 'INPUT', 'error is for restore');
});

test('REFRESH SEMANTIC VIEW v: an entry for the host, the name in full (#19)', () => {
  const v = createViews();
  v.define('contoso', tmslToModel(bim), { schema: 'sales' });
  assert.deepEqual(v.rewrite('REFRESH SEMANTIC VIEW memory.sales.contoso'), [{ refresh: { name: 'sales.contoso', exists: true } }]);
  assert.deepEqual(v.rewrite('REFRESH SEMANTIC VIEW contoso'), [{ refresh: { name: 'sales.contoso', exists: true } }]);
  assert.deepEqual(v.rewrite('REFRESH SEMANTIC VIEW nope'), [{ refresh: { name: 'nope', exists: false } }]);
});

test('a view of the schema main is reached with main written too: main.v, db.main.v', async () => {
  const want = await run('SHOW SEMANTIC METRICS IN contoso');
  for (const n of ['main.contoso', 'memory.main.contoso', 'memory.contoso']) assert.deepEqual(await run(`SHOW SEMANTIC METRICS IN ${n}`), want, n);
  const full = createViews({ fullNames: true });
  full.define('contoso', tmslToModel(bim));
  assert.ok(full.rewrite('SHOW SEMANTIC METRICS IN memory.main.contoso')[0].sql);
  assert.ok(full.rewrite('SHOW SEMANTIC METRICS IN memory.contoso')[0].sql);
});

// A host that defines views when a statement names one (#21): the names, from rewrite's own
// tokenizer; and under fullNames, a default db for a name of one part fewer.
test('names(sql, { match }): the names a statement reads views by, defined or not; db for 2-part names (#21)', () => {
  const v = createViews({ fullNames: true, db: 'onelake' });
  v.define('sales_semanticmodel', tmslToModel(bim), { schema: 'ws' });
  assert.equal(v.list()[0].db, 'onelake', 'define reads db as the default');
  const sql = `-- FROM commented.out_semanticmodel
SELECT * FROM ws.sales_semanticmodel s JOIN "my ws"."Other_SemanticModel" o ON 1 = 1
WHERE x = 'FROM str.in_semanticmodel' AND y IN (SELECT 1 FROM t);
SHOW SEMANTIC METRICS IN ws.third_semanticmodel; DESC SEMANTIC VIEW onelake.ws.sales_semanticmodel;
REFRESH SEMANTIC VIEW ws.fourth_semanticmodel; SELECT * FROM (DESCRIBE x.fifth_semanticmodel)`;
  const ours = p => /_semanticmodel$/i.test(p.at(-1));
  assert.deepEqual(v.names(sql, { match: ours }), [
    { parts: ['ws', 'sales_semanticmodel'], view: true },
    { parts: ['my ws', 'Other_SemanticModel'], view: false },
    { parts: ['ws', 'third_semanticmodel'], view: false },
    { parts: ['onelake', 'ws', 'sales_semanticmodel'], view: true },
    { parts: ['ws', 'fourth_semanticmodel'], view: false },
    { parts: ['x', 'fifth_semanticmodel'], view: false },
  ]);
  assert.ok(v.names(sql).some(n => n.parts.join('.') === 't'), 'without match, every relation');
  assert.deepEqual(v.names('SELECT a IS DISTINCT FROM b, c IS NOT DISTINCT FROM d FROM t'), [{ parts: ['t'], view: false }]);
  // ws.model is read in db onelake: no host rewrite of the text first.
  assert.ok(v.rewrite('SELECT AGG(Orders) FROM ws.sales_semanticmodel')[0].sql);
  assert.throws(() => v.names(sql, { match: 1 }), e => e.code === 'INPUT' && /match is a function/.test(e.message));
});

// A model query under SUMMARIZE (or DESCRIBE) in parentheses (#38): DuckDB's Python
// client shows a relation as SELECT * FROM (<its text>).
test('(SUMMARIZE | DESCRIBE <model query>) inside parentheses: the query compiled, the word kept', async () => {
  const q = 'SELECT Product.Color, AGG(Orders) AS orders FROM contoso GROUP BY ALL ORDER BY Color';
  const top = await run(`SUMMARIZE ${q}`);
  const wrapped = await run(`SELECT * FROM (\nSUMMARIZE ${q}\n) AS "unnamed_relation_1"`);
  assert.deepEqual(wrapped, top);
  assert.deepEqual(top.map(r => r.column_name), ['Color', 'orders']);
  const described = await run(`SELECT column_name FROM (DESCRIBE ${q}) AS d`);
  assert.deepEqual(described.map(r => r.column_name), ['Color', 'orders']);
  // (EXPLAIN is no subquery in DuckDB at all.)
});

// views.update() (#46) and views.setFacts() (#42): swap tableSource, metadata, and facts without rebuilding Model.
test('views.update() and views.setFacts(): update tableSource, metadata, and facts in place (#42, #46)', async () => {
  const v = createViews({ viewColumns: [['data_as_of', 'VARCHAR']] });
  v.define('contoso', tmslToModel(bim), { tablesFrom: 'local', columns: { data_as_of: '2026-01-01' } });
  const modelBefore = v.get('contoso').compiler.model;
  const q = 'SELECT Product.ProductKey, AGG("Sales Amount") AS s FROM contoso GROUP BY ALL';
  const sqlBefore = v.rewrite(q)[0].sql;

  v.update('contoso', {
    tableSource: (t, fallback) => `"onelake".${fallback}`,
    tablesFrom: 'onelake',
    columns: { data_as_of: '2026-12-10' },
  });
  assert.equal(v.get('contoso').compiler.model, modelBefore, 'Model instance is reused');
  const sqlUpdated = v.rewrite(q)[0].sql;
  assert.match(sqlUpdated, /"onelake"\."Sales"/);
  assert.match(sqlUpdated, /"onelake"\."Product"/);
  assert.notEqual(sqlUpdated, sqlBefore);
  const [shown] = await h.sql(v.rewrite('SHOW SEMANTIC VIEWS')[0].sql);
  assert.equal(shown.tables_from, 'onelake');
  assert.equal(shown.data_as_of, '2026-12-10');

  const rels = v.get('contoso').compiler.orphanCheck().rels;
  const orphans = Object.fromEntries(rels.map(r => [r.key, false]));
  v.setFacts('contoso', { orphans });
  assert.equal(v.get('contoso').compiler.model, modelBefore, 'setFacts reuses Model instance');
  const sqlWithFacts = v.rewrite(q)[0].sql;
  assert.doesNotMatch(sqlWithFacts, /"Product"/);
  assert.notEqual(sqlWithFacts, sqlUpdated);
  assert.throws(() => v.update('missing', { tablesFrom: 'x' }), e => e.code === 'CATALOG');
  assert.throws(() => v.setFacts('missing', { orphans: {} }), e => e.code === 'CATALOG');
});

test('views.rewrite(sql, { probes }): 2-stage key pruning through semantic views (#43)', async () => {
  const v = createViews();
  v.define('contoso', tmslToModel(bim));
  const q = `SELECT "Product"."Color" AS c, AGG("Sales Amount") AS s FROM contoso WHERE "Customer"."City" = 'Paris' GROUP BY ALL`;
  const plain = v.rewrite(q);
  assert.equal(plain[0].probes, undefined);

  const cache = new Map();
  const r1 = v.rewrite(q, { probes: cache });
  assert.equal(r1[0].probes.length, 1);
  cache.set(r1[0].probes[0].key, (await h.sql(r1[0].probes[0].sql)).map(r => Object.values(r)[0]));

  const r2 = v.rewrite(q, { probes: cache });
  assert.deepEqual(r2[0].probes, []);
  assert.doesNotMatch(r2[0].sql, /"Customer"/);
  const sortRows = rs => [...rs].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  assert.deepEqual(sortRows(await h.sql(r2[0].sql)), sortRows(await h.sql(plain[0].sql)));
  assert.throws(() => v.rewrite(q, { probes: 123 }), e => e.code === 'INPUT');
});

test('SHOW SEMANTIC DIMENSIONS and METRICS expose comment, hidden, and format_string (Ossie, TMSL, FOR METRIC, T-SQL)', async () => {
  const ossie = {
    version: '0.3.0.dev0',
    name: 'demo',
    datasets: [
      {
        name: 'orders',
        source: 'orders',
        fields: [
          { name: 'city', datatype: 'String', description: 'Delivery city', expression: { sql: 'city' } },
          { name: 'units', datatype: 'Integer', expression: { sql: 'units' } },
          { name: 'internal_id', datatype: 'Integer', description: "Order's internal key", extended_metadata: { hidden: true }, expression: { sql: 'internal_id' } },
        ],
        metrics: [
          { name: 'units_sold', description: 'Total units sold', expression: { sql: 'SUM(units)' } },
          { name: 'hidden_rows', extended_metadata: { hidden: true }, expression: { sql: 'COUNT(*)' } },
        ],
      },
      {
        name: 'unrelated',
        source: 'unrelated',
        fields: [{ name: 'note', datatype: 'String', description: 'Unrelated note', expression: { sql: 'note' } }],
      },
    ],
    metrics: [
      { name: 'double_units', description: 'Twice units sold', expression: { sql: 'AGG(orders.units_sold) * 2' } },
    ],
  };

  const v = createViews();
  v.define('demo', ossieToModel(ossie));
  const query = async sql => h.sql(v.rewrite(sql)[0].sql);

  assert.deepEqual(
    await query('SELECT name, hidden, "comment" FROM (SHOW SEMANTIC DIMENSIONS IN demo) ORDER BY name'),
    [
      { name: 'city', hidden: false, comment: 'Delivery city' },
      { name: 'internal_id', hidden: true, comment: "Order's internal key" },
      { name: 'note', hidden: false, comment: 'Unrelated note' },
      { name: 'units', hidden: false, comment: null },
    ],
  );
  assert.deepEqual(
    await query('SELECT name, hidden, "comment" FROM (SHOW SEMANTIC DIMENSIONS IN demo FOR METRIC units_sold) ORDER BY name'),
    [
      { name: 'city', hidden: false, comment: 'Delivery city' },
      { name: 'internal_id', hidden: true, comment: "Order's internal key" },
      { name: 'units', hidden: false, comment: null },
    ],
  );
  assert.deepEqual(
    await query('SELECT name, hidden, "comment" FROM (SHOW SEMANTIC METRICS IN demo) ORDER BY name'),
    [
      { name: 'double_units', hidden: false, comment: 'Twice units sold' },
      { name: 'hidden_rows', hidden: true, comment: null },
      { name: 'units_sold', hidden: false, comment: 'Total units sold' },
    ],
  );

  // TMSL: column format_string, column-level hidden, table-level hidden, and measure hidden/comment/format_string.
  const metaBim = {
    model: {
      tables: [
        {
          name: 'Sales',
          columns: [
            { name: 'Amount', dataType: 'decimal', sourceColumn: 'Amount', formatString: '$#,0.00', description: 'Gross sale amount' },
            { name: 'RowId', dataType: 'int64', sourceColumn: 'RowId', isHidden: true, formatString: '0', description: 'Surrogate key' },
            { name: 'Plain', dataType: 'string', sourceColumn: 'Plain' },
          ],
          measures: [
            { name: 'Revenue', expression: 'SUM(Sales[Amount])', formatString: '$#,0', description: 'Total revenue' },
            { name: 'Internal', expression: 'COUNTROWS(Sales)', isHidden: true, formatString: '#,0', description: "Row's count" },
          ],
        },
        {
          name: 'HiddenDim',
          isHidden: true,
          columns: [{ name: 'Code', dataType: 'string', sourceColumn: 'Code', description: 'From hidden table' }],
        },
      ],
    },
  };
  v.define('meta', tmslToModel(metaBim));
  assert.deepEqual(await query(`SELECT name, format_string, hidden FROM (DESC SEMANTIC VIEW meta)
    WHERE name IN ('Amount', 'Code', 'Internal') ORDER BY name`), [
    { name: 'Amount', format_string: '$#,0.00', hidden: false },
    { name: 'Code', format_string: null, hidden: true },
    { name: 'Internal', format_string: '#,0', hidden: true },
  ]);
  assert.deepEqual(
    await query('SELECT table_name, name, format_string, hidden, "comment" FROM (SHOW SEMANTIC DIMENSIONS IN meta) ORDER BY table_name, name'),
    [
      { table_name: 'HiddenDim', name: 'Code', format_string: null, hidden: true, comment: 'From hidden table' },
      { table_name: 'Sales', name: 'Amount', format_string: '$#,0.00', hidden: false, comment: 'Gross sale amount' },
      { table_name: 'Sales', name: 'Plain', format_string: null, hidden: false, comment: null },
      { table_name: 'Sales', name: 'RowId', format_string: '0', hidden: true, comment: 'Surrogate key' },
    ],
  );
  assert.deepEqual(
    await query('SELECT name, format_string, hidden, "comment" FROM (SHOW SEMANTIC METRICS IN meta) ORDER BY name'),
    [
      { name: 'Internal', format_string: '#,0', hidden: true, comment: "Row's count" },
      { name: 'Revenue', format_string: '$#,0', hidden: false, comment: 'Total revenue' },
    ],
  );

  // T-SQL dialect: non-null comment/format_string as N'...' with escaped quotes and hidden as BIT.
  const tv = createViews({ dialect: 'tsql' });
  tv.define('meta', tmslToModel(metaBim));
  const tDims = tv.rewrite('SHOW SEMANTIC DIMENSIONS IN meta')[0].sql;
  const tMetrics = tv.rewrite('SHOW SEMANTIC METRICS IN meta')[0].sql;
  assert.match(tDims, /N'\$#,0\.00', CAST\(0 AS BIT\), N'Gross sale amount'/);
  assert.match(tDims, /N'0', CAST\(1 AS BIT\), N'Surrogate key'/);
  assert.match(tDims, /CAST\(NULL AS VARCHAR\(8000\)\), CAST\(1 AS BIT\), N'From hidden table'/);
  assert.match(tMetrics, /N'#,0', CAST\(1 AS BIT\), N'Row''s count'/);
});

test('SHOW SEMANTIC VIEWS, DIMENSIONS and METRICS expose model and member comment and ai_context JSON (dax-sql-duckdb#26)', async () => {
  const { parse } = await import('yaml');
  const { readModel } = await import('../formats/model.js');
  const yamlText = `
version: 0.3.0.dev0
name: demo
description: Parcel dispatches
datasets:
  - name: parcels
    source: parcels
    fields:
      - name: zone
        datatype: String
        description: Delivery zone
        ai_context:
          synonyms: [region, delivery zone]
          instructions: Keep uppercase zone codes.
        expression: {sql: zone}
      - {name: qty, datatype: Integer, expression: {sql: qty}}
    metrics:
      - name: dispatched
        description: Parcels dispatched
        ai_context:
          synonyms: [parcel volume, shipments]
          instructions: Primary volume KPI.
        expression: {sql: 'SUM(qty)'}
metrics:
  - name: double_dispatched
    description: Twice parcels dispatched
    ai_context: "Use for stress scenarios."
    expression: {sql: 'AGG(parcels.dispatched) * 2'}
ai_context:
  instructions: |
    Use dispatched for parcel volume.
    Keep zone codes unchanged.
    Preserve 'quotes' and \\backslashes.
  examples:
    - |
      -- Total parcel volume
      SELECT AGG(dispatched) FROM demo;
    - |
      -- Volume by zone
      SELECT zone, AGG(dispatched) FROM demo GROUP BY ALL;
  synonyms:
    - parcel volume
    - shipments
  owner_meta:
    team: logistics
    tier: 1
`;
  const { bim: demoBim } = readModel('ai-context-repro.yaml', yamlText, { parseYaml: parse });
  const baseDatasets = [{
    name: 'parcels', source: 'parcels',
    fields: [{ name: 'zone', datatype: 'String', expression: { sql: 'zone' } }, { name: 'qty', datatype: 'Integer', expression: { sql: 'qty' } }],
    metrics: [{ name: 'dispatched', expression: { sql: 'SUM(qty)' } }],
  }];
  const stringCtxDoc = {
    version: '0.3.0.dev0', name: 'str_ctx', description: "String's context", datasets: baseDatasets,
    ai_context: "Always use dispatched.\nKeep 'W' & \\path intact.",
  };
  const emptyStrDoc = { version: '0.3.0.dev0', name: 'empty_str', datasets: baseDatasets, ai_context: '' };
  const emptyObjDoc = { version: '0.3.0.dev0', name: 'empty_obj', datasets: baseDatasets, ai_context: {} };
  const absentDoc = { version: '0.3.0.dev0', name: 'absent', datasets: baseDatasets };
  const tmslWithDesc = {
    name: 'tmsl_desc',
    model: {
      description: 'TMSL model description',
      tables: [{ name: 'parcels', columns: [{ name: 'zone', dataType: 'string', sourceColumn: 'zone' }, { name: 'qty', dataType: 'int64', sourceColumn: 'qty' }],
        measures: [{ name: 'dispatched', expression: 'SUM(parcels[qty])' }] }],
    },
  };

  // Empty SHOW SEMANTIC VIEWS returns typed comment and JSON ai_context columns with 0 rows.
  const emptyViews = createViews({ viewColumns: [['data_as_of', 'VARCHAR']] });
  const emptyRes = await h.con.runAndReadAll(emptyViews.rewrite('SHOW SEMANTIC VIEWS')[0].sql);
  assert.deepEqual(emptyRes.columnNames(), ['database_name', 'schema_name', 'view_name', 'path', 'tables_from', 'comment', 'ai_context', 'data_as_of']);
  assert.equal(emptyRes.getRowObjectsJS().length, 0);

  const v = createViews({ viewColumns: [['data_as_of', 'VARCHAR']] });
  v.define('demo', tmslToModel(demoBim), { path: 'ai-context-repro.yaml', columns: { data_as_of: 'current data' } });
  v.define('Parcel Alias', tmslToModel(demoBim), { path: 'ai-context-repro.yaml', columns: { data_as_of: 'current data' } });
  v.define('str_ctx', ossieToModel(stringCtxDoc), { path: 'str.yaml' });
  v.define('empty_str', ossieToModel(emptyStrDoc), { path: 'empty-str.yaml' });
  v.define('empty_obj', ossieToModel(emptyObjDoc), { path: 'empty-obj.yaml' });
  v.define('absent', ossieToModel(absentDoc), { path: 'absent.yaml' });
  v.define('tmsl_desc', tmslToModel(tmslWithDesc), { path: 'tmsl.bim' });
  v.define('broken', null, { path: 'broken.yaml', mode: 'restore', error: 'unreadable' });

  const query = async sql => h.sql(v.rewrite(sql)[0].sql);
  const shown = await query(`
    SELECT view_name, "comment", typeof(ai_context) AS col_type, json_type(ai_context) AS jtype, ai_context, data_as_of
    FROM (SHOW SEMANTIC VIEWS)
    ORDER BY view_name
  `);
  const byView = Object.fromEntries(shown.map(r => [r.view_name, r]));

  // Object-valued ai_context: JSON-encoded VARCHAR preserving multiline instructions, ordered examples, synonyms, custom keys.
  assert.equal(byView.demo.comment, 'Parcel dispatches');
  assert.equal(byView.demo.col_type, 'VARCHAR');
  assert.equal(byView.demo.jtype, 'OBJECT');
  assert.equal(byView.demo.data_as_of, 'current data');
  const wantModelAi = {
    instructions: "Use dispatched for parcel volume.\nKeep zone codes unchanged.\nPreserve 'quotes' and \\backslashes.\n",
    examples: [
      '-- Total parcel volume\nSELECT AGG(dispatched) FROM demo;\n',
      '-- Volume by zone\nSELECT zone, AGG(dispatched) FROM demo GROUP BY ALL;\n',
    ],
    synonyms: ['parcel volume', 'shipments'],
    owner_meta: { team: 'logistics', tier: 1 },
  };
  assert.deepEqual(JSON.parse(byView.demo.ai_context), wantModelAi);

  // Member-level ai_context on SHOW SEMANTIC DIMENSIONS (plain and FOR METRIC) and SHOW SEMANTIC METRICS (dataset + model scoped).
  const dims = await query(`
    SELECT name, "comment", typeof(ai_context) AS col_type, ai_context
    FROM (SHOW SEMANTIC DIMENSIONS IN demo)
    ORDER BY name
  `);
  assert.deepEqual(dims.map(r => ({ name: r.name, comment: r.comment, col_type: r.col_type, ai: r.ai_context ? JSON.parse(r.ai_context) : null })), [
    { name: 'qty', comment: null, col_type: 'VARCHAR', ai: null },
    { name: 'zone', comment: 'Delivery zone', col_type: 'VARCHAR', ai: { synonyms: ['region', 'delivery zone'], instructions: 'Keep uppercase zone codes.' } },
  ]);
  const dimsFor = await query(`
    SELECT name, ai_context FROM (SHOW SEMANTIC DIMENSIONS IN demo FOR METRIC dispatched) ORDER BY name
  `);
  assert.deepEqual(dimsFor.map(r => [r.name, r.ai_context ? JSON.parse(r.ai_context) : null]), [
    ['qty', null],
    ['zone', { synonyms: ['region', 'delivery zone'], instructions: 'Keep uppercase zone codes.' }],
  ]);
  const mets = await query(`
    SELECT name, "comment", typeof(ai_context) AS col_type, json_type(ai_context) AS jtype, ai_context
    FROM (SHOW SEMANTIC METRICS IN demo)
    ORDER BY name
  `);
  assert.deepEqual(mets.map(r => ({ name: r.name, comment: r.comment, col_type: r.col_type, jtype: r.jtype, ai: r.ai_context ? JSON.parse(r.ai_context) : null })), [
    { name: 'dispatched', comment: 'Parcels dispatched', col_type: 'VARCHAR', jtype: 'OBJECT', ai: { synonyms: ['parcel volume', 'shipments'], instructions: 'Primary volume KPI.' } },
    { name: 'double_dispatched', comment: 'Twice parcels dispatched', col_type: 'VARCHAR', jtype: 'VARCHAR', ai: 'Use for stress scenarios.' },
  ]);

  // A single description supplies the same context as all three SHOWs, under the registered alias.
  const [view, ...members] = await query('DESCRIBE SEMANTIC VIEW "Parcel Alias"');
  assert.equal(view.extra, 'view');
  assert.equal(view.view_name, 'Parcel Alias');
  assert.equal(view.comment, 'Parcel dispatches');
  assert.deepEqual(JSON.parse(view.ai_context), wantModelAi);
  assert.deepEqual(members.map(r => [r.name, r.comment, r.ai_context]).sort(),
    [...dims, ...mets].map(r => [r.name, r.comment, r.ai_context]).sort());
  const ref = name => members.find(r => r.name === name).sql_reference;
  const composed = await query(`
    SELECT v.view_name, v."comment" AS model_comment, v.ai_context AS model_ai,
           m.kind, m.table_name, m.name, m.data_type, m."comment" AS member_comment, m.ai_context AS member_ai
    FROM (SHOW SEMANTIC VIEWS) v
    JOIN (
      SELECT 'dimension' AS kind, view_name, table_name, name, data_type, "comment", ai_context FROM (SHOW SEMANTIC DIMENSIONS IN "Parcel Alias")
      UNION ALL
      SELECT 'metric' AS kind, view_name, table_name, name, data_type, "comment", ai_context FROM (SHOW SEMANTIC METRICS IN "Parcel Alias")
    ) m ON m.view_name = v.view_name
    ORDER BY m.kind, m.name
  `);
  assert.equal(composed.length, 4);
  for (const r of composed) {
    assert.equal(r.view_name, 'Parcel Alias');
    assert.equal(r.model_comment, 'Parcel dispatches');
    assert.deepEqual(JSON.parse(r.model_ai), wantModelAi);
  }
  assert.deepEqual(composed.map(r => [r.kind, r.name, r.member_ai ? JSON.parse(r.member_ai) : null]), [
    ['dimension', 'qty', null],
    ['dimension', 'zone', { synonyms: ['region', 'delivery zone'], instructions: 'Keep uppercase zone codes.' }],
    ['metric', 'dispatched', { synonyms: ['parcel volume', 'shipments'], instructions: 'Primary volume KPI.' }],
    ['metric', 'double_dispatched', 'Use for stress scenarios.'],
  ]);

  await h.con.run(`CREATE TEMP TABLE parcels(zone VARCHAR, qty INTEGER); INSERT INTO parcels VALUES ('W', 3);`);
  try {
    assert.deepEqual(await query('SELECT AGG(dispatched) AS d FROM "Parcel Alias"'), [{ d: 3 }]);
    assert.deepEqual(await query(`SELECT ${ref('zone')}, ${ref('dispatched')} AS d, ${ref('double_dispatched')} AS d2
      FROM ${view.sql_reference} GROUP BY ALL`), [{ zone: 'W', d: 3, d2: 6 }]);
  } finally {
    await h.con.run('DROP TABLE parcels');
  }

  // Replacing a view updates model and member ai_context immediately.
  v.define('Parcel Alias', ossieToModel({
    version: '0.3.0.dev0', name: 'demo', description: 'Updated parcels',
    ai_context: { instructions: 'Updated rule.', examples: ['SELECT AGG(dispatched) FROM "Parcel Alias";'] },
    datasets: [{ name: 'parcels', source: 'parcels',
      fields: [{ name: 'zone', datatype: 'String', ai_context: { synonyms: ['area'] }, expression: { sql: 'zone' } }, { name: 'qty', datatype: 'Integer', expression: { sql: 'qty' } }],
      metrics: [{ name: 'dispatched', expression: { sql: 'SUM(qty)' } }] }],
  }), { path: 'ai-context-repro.yaml', mode: 'replace' });
  const [replacedView] = await query(`SELECT "comment", ai_context FROM (SHOW SEMANTIC VIEWS) WHERE view_name = 'Parcel Alias'`);
  assert.equal(replacedView.comment, 'Updated parcels');
  assert.deepEqual(JSON.parse(replacedView.ai_context), { instructions: 'Updated rule.', examples: ['SELECT AGG(dispatched) FROM "Parcel Alias";'] });
  const [replacedZone] = await query(`SELECT ai_context FROM (SHOW SEMANTIC DIMENSIONS IN "Parcel Alias") WHERE name = 'zone'`);
  assert.deepEqual(JSON.parse(replacedZone.ai_context), { synonyms: ['area'] });
  const [updated, updatedZone] = await query('DESC SEMANTIC VIEW "Parcel Alias"');
  assert.equal(updated.ai_context, replacedView.ai_context);
  assert.equal(updatedZone.ai_context, replacedZone.ai_context);

  // SQL JSON operators work directly on the ai_context column.
  const [extracted] = await query(`
    SELECT
      ai_context->>'$.instructions' AS instructions,
      ai_context->>'$.examples[0]' AS ex0,
      ai_context->>'$.examples[1]' AS ex1,
      ai_context->'$.synonyms' AS synonyms,
      ai_context->'$.owner_meta'->>'$.team' AS team
    FROM (SHOW SEMANTIC VIEWS)
    WHERE view_name = 'demo'
  `);
  assert.equal(extracted.instructions, wantModelAi.instructions);
  assert.equal(extracted.ex0, wantModelAi.examples[0]);
  assert.equal(extracted.ex1, wantModelAi.examples[1]);
  assert.deepEqual(JSON.parse(extracted.synonyms), ['parcel volume', 'shipments']);
  assert.equal(extracted.team, 'logistics');

  // String-valued ai_context (including empty string), empty object, absent, TMSL, and restored error view.
  assert.equal(byView.str_ctx.comment, "String's context");
  assert.equal(byView.str_ctx.jtype, 'VARCHAR');
  assert.equal(JSON.parse(byView.str_ctx.ai_context), "Always use dispatched.\nKeep 'W' & \\path intact.");
  assert.equal(byView.empty_str.jtype, 'VARCHAR');
  assert.equal(JSON.parse(byView.empty_str.ai_context), '');
  assert.equal(byView.empty_obj.jtype, 'OBJECT');
  assert.deepEqual(JSON.parse(byView.empty_obj.ai_context), {});
  assert.equal(byView.absent.comment, null);
  assert.equal(byView.absent.ai_context, null);
  assert.equal(byView.absent.jtype, null);
  assert.equal(byView.tmsl_desc.comment, 'TMSL model description');
  assert.equal(byView.tmsl_desc.ai_context, null);
  assert.equal(byView.broken.comment, null);
  assert.equal(byView.broken.ai_context, null);

  for (const name of ['str_ctx', 'empty_str', 'empty_obj', 'absent']) {
    const [model] = await query(`DESCRIBE SEMANTIC VIEW ${name}`);
    assert.equal(model.ai_context, byView[name].ai_context);
  }
  const descRows = await query('DESCRIBE demo');
  assert.deepEqual(Object.keys(descRows[0]), ['column_name', 'column_type', 'null', 'key', 'default', 'extra']);
  assert.deepEqual(descRows.map(r => [r.column_name, r.extra]), [['parcels.zone', 'column'], ['parcels.qty', 'column'], ['dispatched', 'measure'], ['double_dispatched', 'measure']]);

  // DuckDB SQL emits plain VARCHAR (no dependency on the json extension); T-SQL uses N'...' / VARCHAR(8000).
  assert.doesNotMatch(v.rewrite('SHOW SEMANTIC VIEWS')[0].sql, /\bAS JSON\b|::JSON\b/);
  assert.doesNotMatch(v.rewrite('SHOW SEMANTIC DIMENSIONS IN demo')[0].sql, /\bAS JSON\b|::JSON\b/);
  const tv = createViews({ dialect: 'tsql' });
  tv.define('demo', tmslToModel(demoBim));
  tv.define('absent', ossieToModel(absentDoc));
  const tSql = tv.rewrite('SHOW SEMANTIC VIEWS')[0].sql;
  assert.match(tSql, /N'Parcel dispatches', N'\{.*"instructions":.*Preserve ''quotes''/);
  assert.match(tSql, /CAST\(NULL AS VARCHAR\(8000\)\), CAST\(NULL AS VARCHAR\(8000\)\)/);
  assert.match(tv.rewrite('SHOW SEMANTIC DIMENSIONS IN demo')[0].sql, /N'Delivery zone', N'\{.*"synonyms":\["region","delivery zone"\]/);
  assert.match(tv.rewrite('SHOW SEMANTIC METRICS IN demo')[0].sql, /N'Twice parcels dispatched', N'"Use for stress scenarios\."'/);
  assert.match(createViews({ dialect: 'tsql' }).rewrite('SHOW SEMANTIC VIEWS')[0].sql, /CAST\(NULL AS VARCHAR\(8000\)\)\)/);
});




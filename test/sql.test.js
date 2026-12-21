// SQL over the model: each SELECT answers what the DAX query it stands for answers, and its
// errors carry their codes.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { harness, sorted, plain } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';
import { parseQuery } from '../src/parser.js';
import { SqlTranslator } from '../src/sql.js';
import { createCompiler, createViews } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';

let h;
before(async () => { h = await harness(bim, setup); });

const PAIRS = [
  [`SELECT Product.Color, AGG(Orders), AGG(Sales.Quantity), AGG("Sales Amount") FROM model GROUP BY ALL`,
    `EVALUATE SUMMARIZECOLUMNS(Product[Color], "Orders", [Orders], "Quantity", [Quantity], "Sales Amount", [Sales Amount])`],
  // WHERE filters the measures and the groups; HAVING reads the SELECT's names.
  [`SELECT Color, AGG([Sales Amount]) AS s, MEASURE(Orders) o FROM contoso
    WHERE Customer.City = 'Paris' GROUP BY ALL HAVING s > 100`,
    `EVALUATE CALCULATETABLE(FILTER(SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount], "o", [Orders]), [s] > 100), Customer[City] = "Paris")`],
  // A condition on several tables; a HAVING on a measure the SELECT leaves out, and a group.
  [`SELECT Category.Category, AGG(Quantity) q FROM m
    WHERE Product.Name LIKE '%Bike' OR Customer.City IS NULL
    GROUP BY ALL HAVING AGG("Sales Amount") > 500 AND Category.Category <> 'Clothing'`,
    `EVALUATE CALCULATETABLE(FILTER(SUMMARIZECOLUMNS(Category[Category], "q", [Quantity]), [Sales Amount] > 500 && Category[Category] <> "Clothing"),
      FILTER(CROSSJOIN(ALL(Product[Name]), ALL(Customer[City])), RIGHT(Product[Name], 4) = "Bike" || ISBLANK(Customer[City])))`],
  // No GROUP BY: one row. Aggregates of columns.
  [`SELECT SUM(Sales.Amount) total, COUNT(DISTINCT Sales.CustomerKey) c, AGG(Orders) * 2 AS o2 FROM m
    WHERE Product.Price BETWEEN 50 AND 1000 AND 'Date'[Year] IN (2024)`,
    `EVALUATE CALCULATETABLE(ROW("total", SUM(Sales[Amount]), "c", DISTINCTCOUNTNOBLANK(Sales[CustomerKey]), "o2", [Orders] * 2),
      Product[Price] >= 50 && Product[Price] <= 1000, 'Date'[Year] IN {2024})`],
  // The SELECT's order and names; a group by position.
  [`SELECT AGG("Sales Amount") AS s, Category.Category AS cat FROM m
    WHERE Product.Color NOT IN ('Blue') GROUP BY 2`,
    `EVALUATE SELECTCOLUMNS(CALCULATETABLE(SUMMARIZECOLUMNS(Category[Category], "s", [Sales Amount]), NOT(Product[Color] IN {"Blue"})),
      "s", [s], "cat", Category[Category])`],
  // Subtotals: ROLLUP of a column and of a group, each flagged by its GROUPING.
  [`SELECT Category.Category, Product.Color, AGG("Sales Amount") AS s, GROUPING(Product.Color) AS sub FROM m
    GROUP BY Category.Category, ROLLUP(Product.Color)`,
    `EVALUATE SELECTCOLUMNS(SUMMARIZECOLUMNS(Category[Category], ROLLUPADDISSUBTOTAL(Product[Color], "sub"), "s", [Sales Amount]),
      "Category", Category[Category], "Color", Product[Color], "s", [s], "sub", [sub])`],
  // A ROLLUP the SELECT has no GROUPING of: its flags left out of the result.
  [`SELECT Category.Category, Product.Color, AGG("Sales Amount") AS s FROM m GROUP BY ROLLUP(Category.Category, Product.Color)`,
    `EVALUATE SELECTCOLUMNS(SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Category[Category], "a", Product[Color], "b"), "s", [Sales Amount]),
      "Category", Category[Category], "Color", Product[Color], "s", [s])`],
  [`SELECT Category, Color, AGG(Orders) o, GROUPING(Category) "all" FROM m WHERE Customer.City <> 'Paris'
    GROUP BY ROLLUP((Category, Color)) HAVING o > 1`,
    `EVALUATE SELECTCOLUMNS(CALCULATETABLE(FILTER(SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(ROLLUPGROUP(Category[Category], Product[Color]), "all"), "o", [Orders]), [o] > 1),
      Customer[City] <> "Paris"), "Category", Category[Category], "Color", Product[Color], "o", [o], "all", [all])`],
  // CASE, a date, an expression of aggregates.
  [`SELECT 'Date'[Month], CASE WHEN AGG(Orders) > 2 THEN 'many' ELSE 'few' END AS n,
      AGG("Sales Amount") / AGG(Orders) AS per
    FROM m WHERE 'Date'[Date] >= DATE '2024-01-01' GROUP BY ALL`,
    `EVALUATE CALCULATETABLE(SUMMARIZECOLUMNS('Date'[Month], "n", SWITCH(TRUE(), [Orders] > 2, "many", "few"), "per", [Sales Amount] / [Orders]),
      'Date'[Date] >= DATE(2024, 1, 1))`],
  // Constants: a column of every row, never a reason to keep a row no measure has.
  [`SELECT 'orders' AS what, AGG(Orders) AS n FROM m`, `EVALUATE ROW("what", "orders", "n", [Orders])`],
  [`SELECT Color, 'x' || 'y' AS tag, 2 * 3 six, AGG(Orders) o FROM m GROUP BY ALL HAVING tag = 'xy'`,
    `EVALUATE SELECTCOLUMNS(SUMMARIZECOLUMNS(Product[Color], "o", [Orders]), "Color", Product[Color], "tag", "xy", "six", 6, "o", [o])`],
  [`SELECT 'only' AS a, 1 AS b FROM m`, `EVALUATE ROW("a", "only", "b", 1)`],
];

test('a SELECT answers what its DAX answers', async () => {
  for (const [sql, dax] of PAIRS) assert.deepEqual(sorted(await h.run(sql)), sorted(await h.run(dax)), sql);
});

test('a total is the sum alone: no one-row table crossed with it', async () => {
  const { sql } = h.dax.compile('SELECT AGG(Quantity) AS q FROM m');
  assert.doesNotMatch(sql, /CROSS JOIN|SELECT 1 AS/i, sql);
  assert.deepEqual(await h.run('SELECT AGG(Quantity) AS q FROM m'), await h.run('EVALUATE ROW("q", [Quantity])'));
});

test('ORDER BY, LIMIT and OFFSET', async () => {
  const all = await h.run(`EVALUATE SUMMARIZECOLUMNS(Product[Name], "s", [Sales Amount]) ORDER BY [s] DESC, Product[Name]`);
  assert.deepEqual(await h.run(`SELECT Product.Name, AGG("Sales Amount") s FROM m GROUP BY ALL ORDER BY s DESC, 1`), all);
  assert.deepEqual(await h.run(`SELECT Product.Name, AGG("Sales Amount") s FROM m GROUP BY ALL ORDER BY AGG("Sales Amount") DESC, Product.Name LIMIT 2 OFFSET 1`), all.slice(1, 3));
  // By an aggregate the SELECT leaves out.
  const byQty = await h.run(`EVALUATE SUMMARIZECOLUMNS(Product[Name], "s", [Sales Amount]) ORDER BY [Quantity] DESC, Product[Name]`);
  assert.deepEqual(await h.run(`SELECT Product.Name, AGG("Sales Amount") s FROM m GROUP BY ALL ORDER BY AGG(Quantity) DESC, Name`), byQty);
  // ORDER BY ALL: every column, left to right, in one direction.
  assert.deepEqual(await h.run(`SELECT Color, AGG(Orders) AS orders FROM m GROUP BY ALL ORDER BY ALL`),
    await h.run(`SELECT Color, AGG(Orders) AS orders FROM m GROUP BY ALL ORDER BY 1, 2`));
  assert.deepEqual(await h.run(`SELECT Category.Category, Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY ALL DESC NULLS LAST`),
    await h.run(`SELECT Category.Category, Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY 1 DESC, 2 DESC, 3 DESC`));
});

test('FETCH FIRST n ROWS WITH TIES keeps the ties, ONLY is LIMIT', async () => {
  const top = `EVALUATE TOPN(2, SUMMARIZECOLUMNS(Product[Color], "o", [Orders]), [o], DESC) ORDER BY [o] DESC, Product[Color]`;
  assert.deepEqual(await h.run(`SELECT Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY o DESC, Color FETCH FIRST 2 ROWS WITH TIES`),
    await h.run(`EVALUATE TOPN(2, SUMMARIZECOLUMNS(Product[Color], "o", [Orders]), [o], DESC, Product[Color], ASC) ORDER BY [o] DESC, Product[Color]`));
  assert.deepEqual(sorted(await h.run(`SELECT Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY o DESC FETCH FIRST 2 ROWS WITH TIES`)), sorted(await h.run(top)));
  assert.deepEqual(await h.run(`SELECT Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY o DESC, Color FETCH FIRST 2 ROWS ONLY`),
    await h.run(`SELECT Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY o DESC, Color LIMIT 2`));
});

test('a SELECT is the tree of the DAX it prints', () => {
  const t = new SqlTranslator(h.dax.model);
  const bare = x => JSON.parse(JSON.stringify(x, (k, v) => (k === 'pos' ? undefined : v)));
  for (const sql of [...PAIRS.map(([s]) => s), `SELECT Color, AGG(Orders) o FROM m GROUP BY ALL ORDER BY o DESC FETCH FIRST 2 ROWS WITH TIES`,
    `SELECT Product.Name, AGG("Sales Amount") s FROM m WHERE 'Date'[Date] >= TIMESTAMP '2024-01-01 10:30' AND Product.Name LIKE 'Mount%' GROUP BY ALL ORDER BY AGG(Quantity) DESC`]) {
    const { query } = t.translate(sql);
    assert.deepEqual(bare(parseQuery(h.dax.sqlToDax(sql).dax)), bare(query), sql);
  }
});

test('a measure keeps its own filters', async () => {
  // WHERE is the only filter: Red Sales replaces the color the WHERE asks for, as in DAX.
  const [r] = await h.run(`SELECT AGG("Red Sales") r, AGG("Sales Amount") s FROM m WHERE Product.Color = 'Black'`);
  const [d] = await h.run(`EVALUATE CALCULATETABLE(ROW("r", [Red Sales], "s", [Sales Amount]), Product[Color] = "Black")`);
  assert.deepEqual(r, d);
});

test('SQL errors carry their codes', async () => {
  const fails = async (sql, code) => {
    await assert.rejects(() => h.run(sql), e => e.name === 'DaxError' && e.code === code, sql);
  };
  await fails('SELECT Color, AGG("Sales Amount" FROM m GROUP BY ALL', 'SYNTAX');
  await fails('SELECT Color FROM m GROUP BY ALL LIMIT x', 'SYNTAX');
  await fails('SELECT Nope, AGG("Sales Amount") FROM m GROUP BY ALL', 'SEMANTIC');
  await fails('SELECT City, AGG("Sales Amount") FROM m GROUP BY ALL', 'SEMANTIC');
  await fails('SELECT Color, AGG("Sales Amount") FROM m', 'SEMANTIC');
  await fails('SELECT Color, AGG("Sales Amount") FROM m GROUP BY Category.Category', 'SEMANTIC');
  await fails('SELECT Color, "Sales Amount" FROM m GROUP BY ALL', 'SEMANTIC');
  await fails('SELECT Color, SUM("Sales Amount") FROM m GROUP BY ALL', 'SEMANTIC');
  await fails('SELECT AGG(Product.Color) FROM m', 'SEMANTIC');
  await fails("SELECT AGG('Sales Amount') FROM m", 'SEMANTIC');
  await fails(`SELECT Color FROM m WHERE AGG("Sales Amount") > 1 GROUP BY ALL`, 'SEMANTIC');
  await fails(`SELECT Color, AGG(Orders) FROM m GROUP BY ALL HAVING Customer.City = 'Paris'`, 'SEMANTIC');
  await fails('SELECT Color, AGG(Orders) AS Color FROM m GROUP BY ALL', 'SEMANTIC');
  await fails('SELECT * FROM m', 'ERROR');
  await fails('SELECT DISTINCT Color FROM m', 'ERROR');
  await fails('SELECT Color FROM Sales JOIN Product ON 1 = 1', 'ERROR');
  await fails('SELECT COUNT(*) FROM m', 'ERROR');
  await fails('SELECT UPPER(Color), AGG(Orders) FROM m GROUP BY ALL', 'ERROR');
  await fails(`SELECT AGG(Orders) FROM m WHERE Product.Name LIKE 'a_c'`, 'ERROR');
  await fails('SELECT Color, AGG(Orders) FROM m GROUP BY ALL ORDER BY Color NULLS LAST', 'ERROR');
  await fails('SELECT Color, AGG(Orders) FROM m GROUP BY ALL ORDER BY ALL NULLS LAST', 'ERROR');
  await fails('SELECT Color, AGG(Orders), GROUPING(Color) g FROM m GROUP BY ALL', 'SEMANTIC');
  await fails('SELECT Color, AGG(Orders), GROUPING(Color) g FROM m GROUP BY Color, ROLLUP(Color)', 'SEMANTIC');
  await fails('SELECT Color, AGG(Orders) FROM m GROUP BY ALL FETCH FIRST 2 ROWS WITH TIES', 'SEMANTIC');
  await fails('SELECT Color, AGG(Orders) FROM m GROUP BY ALL ORDER BY 2 LIMIT 1 FETCH FIRST 2 ROWS ONLY', 'SYNTAX');
});

test('isSql and sqlToDax', () => {
  assert.equal(h.dax.isSql('  -- a comment\n select 1'), true);
  assert.equal(h.dax.isSql('EVALUATE ROW("x", 1)'), false);
  const { dax, limit, offset } = h.dax.sqlToDax('SELECT Color, AGG(Orders) FROM m GROUP BY ALL LIMIT 5');
  assert.equal(dax, `EVALUATE SUMMARIZECOLUMNS('Product'[Color], "Orders", 'Sales'[Orders])`);
  assert.deepEqual([limit, offset], [5, null]);
});

test('a SELECT over the model is a relation of any SQL', async () => {
  const st = text => h.dax.compileStatement(text);
  const run = async text => h.sql(st(text).sql);
  const byColor = await h.run(`SELECT Color, AGG(Orders) o FROM model GROUP BY ALL`);
  // A WITH's query, joined to a table of the engine; '::' and a dollar string pass through.
  const cte = await run(`WITH m AS (SELECT Color, AGG(Orders) o FROM model GROUP BY ALL)
    SELECT m.Color, m.o::INTEGER AS o, $$it's$$ AS s, p.n FROM m
    JOIN (SELECT "Color", COUNT(*) AS n FROM "Product" GROUP BY ALL) p ON p."Color" = m.Color`);
  assert.equal(cte.length, byColor.filter(r => r.Color != null).length);
  // An E'...' string's backslash takes the quote after it.
  const esc = await run(`WITH m AS (SELECT Color, AGG(Orders) o FROM model GROUP BY ALL) SELECT E'it\\'s (' AS s, count(*) AS n FROM m`);
  assert.equal(esc[0].s, "it's (");
  assert.throws(() => st(`SELECT E'it\\' FROM model`), e => e.code === 'SYNTAX');
  assert.ok(cte.every(r => r.s === "it's" && r.n > 0));
  // Two arms of a UNION, a FROM subquery, IN.
  const both = await run(`(SELECT Color AS k, AGG(Orders) v FROM model GROUP BY ALL)
    UNION ALL (SELECT Category.Category, AGG(Orders) FROM model GROUP BY ALL)`);
  assert.equal(both.length, byColor.length + (await h.run(`SELECT Category.Category, AGG(Orders) FROM model GROUP BY ALL`)).length);
  // Arms with no parentheses: the ORDER BY after the last one is the whole's.
  const bare = await run(`SELECT Color AS k, AGG(Orders) v FROM model GROUP BY ALL
    UNION ALL SELECT Category.Category, AGG(Orders) FROM model GROUP BY ALL ORDER BY 2 DESC`);
  assert.equal(bare.length, both.length);
  assert.ok(bare.every((r, i) => i === 0 || (bare[i - 1].v ?? -Infinity) >= (r.v ?? -Infinity)));
  // Arms that label their row with a constant.
  const [o] = await h.run(`SELECT AGG(Orders) n FROM model`), [q] = await h.run(`SELECT AGG(Quantity) n FROM model`);
  assert.deepEqual(sorted(await run(`(SELECT 'orders' AS what, AGG(Orders) n FROM model) UNION ALL (SELECT 'quantity', AGG(Quantity) FROM model)`)),
    sorted([{ what: 'orders', n: o.n }, { what: 'quantity', n: q.n }]));
  assert.deepEqual(sorted(await run(`SELECT * FROM (SELECT Color, AGG(Orders) o FROM model GROUP BY ALL) WHERE o > 0`)),
    sorted(byColor.filter(r => r.o > 0)));
  const top = await run(`SELECT "Name" FROM "Product" WHERE "Color" IN
    (SELECT Color FROM model GROUP BY ALL HAVING AGG(Orders) > 1) ORDER BY 1`);
  assert.ok(top.length > 0);
  // FETCH ... WITH TIES inside: the relation keeps its own rows.
  assert.deepEqual(sorted(await run(`WITH t AS (SELECT Color, AGG(Orders) o FROM model GROUP BY ALL ORDER BY o DESC FETCH FIRST 2 ROWS WITH TIES) SELECT * FROM t`)),
    sorted(await h.run(`SELECT Color, AGG(Orders) o FROM model GROUP BY ALL ORDER BY o DESC FETCH FIRST 2 ROWS WITH TIES`)));
  // Each relation's DAX, for a log.
  assert.deepEqual(st(`SELECT * FROM (SELECT Color, AGG(Orders) FROM model GROUP BY ALL)`).relations.map(r => r.dax),
    [`EVALUATE SUMMARIZECOLUMNS('Product'[Color], "Orders", 'Sales'[Orders])`]);
  // A whole SELECT over the model is compiled as compile does; SQL without the model is left as it is.
  const whole = `SELECT Color, AGG(Orders) FROM model GROUP BY ALL LIMIT 2`;
  assert.equal(st(whole).sql, h.dax.compile(whole).sql);
  const projected = `SELECT Color IS DISTINCT FROM 'Red' AS other FROM model.Product`;
  assert.deepEqual(sorted(await run(`SELECT * FROM (${projected}) AS p`)),
    sorted(await h.sql(`SELECT "Color" IS DISTINCT FROM 'Red' AS other FROM "Product"`)));
  for (const plain of [`SELECT 'FROM model' AS x -- FROM model\n/* (SELECT a FROM model) */`, `SELECT "model" FROM (SELECT 1 AS "model")`])
    assert.deepEqual(st(plain), { sql: plain, relations: [] });
});

test('the model is named only as a relation', () => {
  const fails = (text, code) => assert.throws(() => h.dax.compileStatement(text), e => e.name === 'DaxError' && e.code === code, text);
  fails('SELECT * FROM "Product" JOIN model ON 1 = 1', 'SEMANTIC');
  fails('WITH x AS (SELECT 1) SELECT Color, AGG(Orders) FROM model GROUP BY ALL', 'SEMANTIC');
  fails('SELECT * FROM (SELECT Nope, AGG(Orders) FROM model GROUP BY ALL)', 'SEMANTIC');
  fails('SELECT * FROM (SELECT 1', 'SYNTAX');
  fails("SELECT 'x", 'SYNTAX');
  fails('EVALUATE ROW("x", 1)', 'ERROR');
  fails('DEFINE MEASURE Sales[x] = 1 EVALUATE ROW("x", [x])', 'ERROR');
});

// The SQL front end's join of a fact with no key (contoso grid-0291's shape): the fact's rows
// matched on every column to the joined rows. Each row is its own extension's (two rows alike in
// every column have the same): no DISTINCT of the fact, no join on its every column.
test('a fact matched on every column to its joined rows is its rows whose own join holds', async () => {
  const cols = ['OrderDate', 'ShipDate', 'ProductKey', 'CustomerKey', 'Qty', 'Amount'];
  const dax = `DEFINE
VAR __v1 = GENERATE(SELECTCOLUMNS('Sales', ${cols.map(c => `"f.${c}", 'Sales'[${c}]`).join(', ')}), FILTER(SELECTCOLUMNS('Date', "o.Date", 'Date'[Date], "o.Quarter", 'Date'[Quarter]), ([f.ShipDate] = [o.Date])))
VAR __v2 = DISTINCT(SELECTCOLUMNS(__v1, "Quarter", [o.Quarter]))
EVALUATE SELECTCOLUMNS(ADDCOLUMNS(__v2, "__m1", CALCULATE([Sales Amount], REMOVEFILTERS(), TREATAS(SELECTCOLUMNS(FILTER(__v1, NOT(${cols.map(c => `ISBLANK([f.${c}])`).join(' && ')}) && ([o.Quarter] == [Quarter])), ${cols.map((c, i) => `"__k${i + 1}", [f.${c}]`).join(', ')}), ${cols.map(c => `'Sales'[${c}]`).join(', ')}))), "Quarter", [Quarter], "v", [__m1])`;
  const { sql } = h.dax.compile(dax);
  assert.ok((sql.match(/IS NOT DISTINCT FROM/g) ?? []).length < cols.length && !/EXISTS/.test(sql), sql);
  const want = await h.sql(`SELECT d."Quarter" AS "Quarter", CAST(SUM(s."Amount") AS DOUBLE) AS v FROM "Sales" s JOIN "Date" d ON s."ShipDate" = d."Date" GROUP BY 1`);
  assert.deepEqual(sorted(await h.run(dax)), sorted(want));
});

// Parameter markers (#26): written back in the compiled SQL for the engine to bind, a ? as $n
// (the n-th, across the statement), each answer the one of the value written in.
test('a parameter marker (?, $1, $name) is bound by the engine as the value written in would be', async () => {
  const bound = async (text, params) => {
    const p = await h.con.prepare(h.dax.compileStatement(text).sql);
    if (Array.isArray(params)) params.forEach((v, i) => p.bindValue(i + 1, v));
    else for (const [k, v] of Object.entries(params)) p.bindValue(p.parameterIndex(k), v);
    return (await p.runAndReadAll()).getRowObjectsJS().map(plain);
  };
  const same = async (marked, params, written) =>
    assert.deepEqual(sorted(await bound(marked, params)), sorted(await h.sql(h.dax.compileStatement(written).sql)), marked);
  await same(`SELECT Customer.City, AGG("Sales Amount") AS s FROM model WHERE Customer.City = ? GROUP BY ALL`, ['Paris'],
    `SELECT Customer.City, AGG("Sales Amount") AS s FROM model WHERE Customer.City = 'Paris' GROUP BY ALL`);
  await same(`SELECT AGG("Sales Amount") AS s FROM model WHERE Customer.City = $city AND Product.Color IN ($a, $b)`, { city: 'Paris', a: 'Red', b: 'Blue' },
    `SELECT AGG("Sales Amount") AS s FROM model WHERE Customer.City = 'Paris' AND Product.Color IN ('Red', 'Blue')`);
  await same(`SELECT Product.Color, AGG("Sales Amount") AS s FROM model WHERE Product.ProductKey BETWEEN $1 AND $2 GROUP BY ALL HAVING s > $3`, [1, 3, 1000],
    `SELECT Product.Color, AGG("Sales Amount") AS s FROM model WHERE Product.ProductKey BETWEEN 1 AND 3 GROUP BY ALL HAVING s > 1000`);
  await same(`SELECT AGG(Orders) AS o FROM model WHERE Customer.City = CAST(? AS VARCHAR)`, ['London'],
    `SELECT AGG(Orders) AS o FROM model WHERE Customer.City = 'London'`);
  await same(`SELECT AGG(Orders) AS o FROM model WHERE Product.ProductKey = TRY_CAST(? AS INTEGER)`, ['bad'],
    `SELECT AGG(Orders) AS o FROM model WHERE Product.ProductKey = NULL`);
  // A blank bound is DAX's blank: = BLANK() keeps the blank (and empty) values.
  await same(`SELECT AGG(Orders) AS o FROM model WHERE Customer.City = ?`, [null], `SELECT AGG(Orders) AS o FROM model WHERE Customer.City IS NULL OR Customer.City = ''`);
  // The statement's own ? after the model's, numbered across it; the model's written twice is one.
  const { sql } = h.dax.compileStatement(`SELECT o FROM (SELECT AGG(Orders) AS o FROM model WHERE Customer.City = ?) WHERE o > ?`);
  assert.match(sql, /\$1/);
  assert.match(sql, /o > \$2$/);
  assert.doesNotMatch(sql, /\?/);
  // A view's query too.
  const views = createViews();
  views.define('nem', tmslToModel(bim));
  const [{ sql: viewSql }] = views.rewrite(`SELECT AGG(Orders) AS o FROM nem WHERE Customer.City = ?`);
  const p = await h.con.prepare(viewSql);
  p.bindValue(1, 'Paris');
  assert.deepEqual((await p.runAndReadAll()).getRowObjectsJS().map(plain).map(r => r.o), (await h.run(`SELECT AGG(Orders) AS o FROM model WHERE Customer.City = 'Paris'`)).map(r => r.o));
  // Where its type is not known, or in a dialect that writes none, it is said.
  const fails = (f, code, re) => assert.throws(f, e => e.code === code && re.test(e.message), re);
  fails(() => h.dax.compileStatement(`SELECT AGG(Orders) + ? AS o FROM model`), 'SEMANTIC', /the parameter \$1: its type is not known here \(write CAST/);
  fails(() => h.dax.compileStatement(`SELECT AGG(Orders) FROM model WHERE Customer.City = ? AND Product.Color = $1`), 'SYNTAX', /\? and \$ together/);
  fails(() => createCompiler(tmslToModel(bim), { dialect: 'tsql' }).compileStatement(`SELECT AGG(Orders) FROM model WHERE Customer.City = ?`), 'ERROR', /tsql's SQL has no parameters/);
});

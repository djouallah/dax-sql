// Smoke tests: the compiler is not broken. Each query compiles and its SQL runs on DuckDB; the
// errors carry their codes; the SQL keeps the shape the design relies on. Whether the answers
// are DAX's is checked elsewhere.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { harness, sorted } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';
import { createCompiler } from '../src/index.js';

let h;
before(async () => { h = await harness(bim, setup); });

test('a currency measure selected against a whole number divides its ticks by a double', async () => {
  const q = `DEFINE MEASURE Sales[AmountToSplit] = CURRENCY(900719925474) + CURRENCY(0.0997)
    EVALUATE SELECTCOLUMNS({1,2},"k",[Value],
      "x",IF([Value]=1,[AmountToSplit],0)/2.0,
      "y",DIVIDE(IF([Value]=1,[AmountToSplit],0),2.0)) ORDER BY [k]`;
  const rows = await h.con.runAndReadAll(h.dax.compile(q).sql);
  assert.deepEqual(rows.getRows(), [[1n, 450359962737.0498, 450359962737.0498], [2n, 0, 0]]);
});

test('calculation item filters ignore ASCII case for equality, IN and TREATAS', async () => {
  const [r] = await h.run(`EVALUATE ROW("base", [Sales Amount],
    "direct", CALCULATE([Sales Amount], DATESYTD('Date'[Date])),
    "eq", CALCULATE([Sales Amount], 'Time Calc'[Time Calc] = "ytd"),
    "member", CALCULATE([Sales Amount], 'Time Calc'[Time Calc] IN {"YtD"}),
    "bound", CALCULATE([Sales Amount], TREATAS({"ytD"}, 'Time Calc'[Time Calc])))`);
  assert.notEqual(r.base, r.direct);
  assert.deepEqual([r.eq, r.member, r.bound], [r.direct, r.direct, r.direct]);
});

test('table serialization keeps TOPN heap order and caps data rather than rowCount', async () => {
  const [r] = await h.run(`EVALUATE VAR t = TOPN(4,{(4,"A"),(7,"B"),(1,"C"),(3,"D"),(9,"E")},[Value1],ASC)
    RETURN ROW("doc", TOJSON(t,2), "csv", TOCSV({"a,b"},1))`);
  assert.deepEqual(JSON.parse(r.doc), { header: ['[Value1]', '[Value2]'], rowCount: 4, data: [[7,'B'],[4,'A']] });
  assert.equal(r.csv, '[Value]\n"a,b"');
});

test('NETWORKDAYS counts unique working holidays and reverses the sign with the interval', async () => {
  const [r] = await h.run(`EVALUATE ROW("work", NETWORKDAYS(DATE(2023,1,9),DATE(2023,1,1),1,
    {DATE(2023,1,2),DATE(2023,1,2),DATE(2023,1,8)}))`);
  assert.equal(r.work, -5);
});

test('a hierarchy subtotal ranks its rolled-up sum against direct parent sums', async () => {
  const c = createCompiler({ tables: [{ name: 'F', columns: [{ name: 'id', type: 'int', key: true },
    { name: 'parent', type: 'string' }, { name: 'child', type: 'string' }, { name: 'v', type: 'double' }] }] });
  const { sql } = c.compile(`DEFINE MEASURE F[net] = SUM(F[v])
    EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(F[parent],"pt",F[child],"ct"),
      "v",[net],"r",IF(ISINSCOPE(F[parent]),RANKX(ALLSELECTED(F[parent]),[net])))`);
  for (const order of ['ASC', 'DESC']) {
    await h.con.run(`CREATE OR REPLACE TEMP TABLE F AS SELECT * FROM (VALUES
      (1,'A','x',1e16::DOUBLE),(2,'A','y',-1e16::DOUBLE),(3,'A','x',1),(4,'B','z',2)
    ) t(id,parent,child,v) ORDER BY id ${order}`);
    const ranks = (await h.sql(sql)).filter(r => !r.pt && r.ct).map(r => [r.parent, r.r]).sort();
    assert.deepEqual(ranks, [['A', 3], ['B', 1]]);
  }
});

const QUERIES = [
  'EVALUATE ROW("s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "s", [Sales Amount])',
  'EVALUATE SUMMARIZECOLUMNS(Category[Category], Customer[City], "s", [Sales Amount], "o", [Orders])',
  'EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Category[Category], "t"), "s", [Sales Amount], "in", ISINSCOPE(Category[Category]))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "share", DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLSELECTED(Product))))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Name], TREATAS({"Paris"}, Customer[City]), TREATAS({"Red"}, Product[Color]), "s", [Sales Amount], "a", CALCULATE([Sales Amount], ALL(Customer)), "n", COUNTROWS(ALLSELECTED(Customer)))',
  'EVALUATE ROW("k", CALCULATE([Sales Amount], KEEPFILTERS(Product[Color] = "Red")), "a", CALCULATE([Sales Amount], ALL(Sales)))',
  'EVALUATE ROW("u", CALCULATE([Sales Amount], USERELATIONSHIP(Sales[ShipDate], \'Date\'[Date])), "c", CALCULATE(COUNTROWS(Customer), CROSSFILTER(Sales[CustomerKey], Customer[CustomerKey], BOTH)))',
  'EVALUATE ROW("m", MAXX(VALUES(Customer[Customer]), [Sales Amount]), "f", COUNTROWS(FILTER(Product, [Sales Amount] > 100)))',
  'EVALUATE ADDCOLUMNS(SUMMARIZE(Sales, Product[Color], Customer[City]), "s", [Sales Amount])',
  'EVALUATE GROUPBY(Sales, Product[Color], "n", SUMX(CURRENTGROUP(), Sales[Qty]))',
  'EVALUATE GENERATE(VALUES(Category[Category]), TOPN(1, VALUES(Product[Name]), [Sales Amount]))',
  'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "r", RANKX(ALL(Product[Name]), [Sales Amount]))',
  'EVALUATE SUMMARIZECOLUMNS(\'Date\'[Year], \'Date\'[Month], "ytd", TOTALYTD([Sales Amount], \'Date\'[Date]), "py", CALCULATE([Sales Amount], SAMEPERIODLASTYEAR(\'Date\'[Date])))',
  'EVALUATE ROW("p", CALCULATE([Sales Amount], DATESINPERIOD(\'Date\'[Date], DATE(2024, 3, 31), -3, MONTH)), "m", CALCULATE([Sales Amount], PREVIOUSMONTH(\'Date\'[Date])))',
  'EVALUATE UNION(EXCEPT(VALUES(Product[Color]), {"Red"}), INTERSECT(VALUES(Customer[City]), {"Paris"}))',
  'EVALUATE ROW("v", SELECTEDVALUE(Product[Color], "many"), "l", LOOKUPVALUE(Product[Price], Product[Name], "Cap"), "c", CONCATENATEX(VALUES(Customer[City]), Customer[City], ", "))',
  'EVALUATE ADDCOLUMNS(VALUES(\'Date\'[Month]), "prev", CALCULATE([Sales Amount], OFFSET(-1, ALLSELECTED(\'Date\'[Month]), ORDERBY(\'Date\'[Month]))))',
  'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "r", RANK(DENSE, ALL(Product[Name]), ORDERBY([Sales Amount], DESC)))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], Product[Name], "r", RANK(SKIP, ALL(Product[Color], Product[Name]), ORDERBY(Product[Color], DESC)))',
  'EVALUATE ROW("f", FORMAT(1234.5, "#,##0.00"), "d", FORMAT(DATE(2024, 1, 5), "yyyy-mm-dd"), "t", "x" & BLANK())',
  'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "l", LEN(Product[Name]), "x", FIXED([Sales Amount], 1, TRUE), "f", FIND("a", Product[Name], 1, 0))',
  'DEFINE MEASURE Sales[Twice] = [Sales Amount] * 2 VAR x = 3 EVALUATE ROW("t", [Twice] + x)',
  'EVALUATE DATATABLE("a", INTEGER, "b", STRING, {{1, "x"}, {2, "y"}})',
  'EVALUATE TOPN(2, SUMMARIZECOLUMNS(Product[Name], "s", [Sales Amount]), [s], DESC) ORDER BY [s] DESC',
  `DEFINE COLUMN V[r] = RANK(ORDERBY([s], DESC)) TABLE V = SELECTCOLUMNS(SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Product[Color], "t"), "s", [Sales Amount]), "c", Product[Color], "t", [t], "s", [s]) WITH VISUAL SHAPE AXIS rows GROUP [c] TOTAL [t] ORDER BY [c] ASC DENSIFY "d" EVALUATE SELECTCOLUMNS(FILTER(V, NOT V[t]), "'V'[c]", V[c], "'V'[r]", V[r]) ORDER BY 'V'[r], 'V'[c]`,
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "p", PERCENTILEX.INC(VALUES(Customer[City]), [Sales Amount], 0.3), "m", MEDIANX(VALUES(Customer[City]), [Sales Amount]), "c", PERCENTILE.EXC(Sales[Amount], 0.5), "a", AVERAGEX(Sales, Sales[Amount] * 1.5))',
  'EVALUATE NATURALLEFTOUTERJOIN(SELECTCOLUMNS(Category, "n", CALCULATE(MAXX(Product, Product[Name]))), SELECTCOLUMNS(Product, "n", Product[Name] & ""))',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "q", [Sales Amount] / 7, "d", DIVIDE([Sales Amount], [Orders]), "z", DIVIDE([Sales Amount], 0, 1), "i", DIVIDE(IF(ISINSCOPE(Product[Color]), [Sales Amount] / 3, 0.5), 7), "w", SWITCH(TRUE(), ISINSCOPE(Product[Color]), [Sales Amount], 1.5) / 3)',
  'EVALUATE SUMMARIZECOLUMNS(Product[Color], "t", DIVIDE(IF(TRUE(), [Sales Amount], 0.5), 7), "f", DIVIDE(IF(1 = 2, 0.5, [Sales Amount]), 7), "s", SWITCH(2, 1, 0.5, 2, [Sales Amount] * 2, 1.5) / 7, "m", SWITCH(TRUE(), 1 > 2, "x", ISINSCOPE(Product[Color]), [Sales Amount], 1.5))',
  'EVALUATE SUMMARIZECOLUMNS(Customer[City], "t", [Target], "n", CALCULATE([Sales Amount], ALLNOBLANKROW(Customer)), "b", CALCULATE([Sales Amount], TREATAS({BLANK()}, Sales[CustomerKey])))',
];

test('the queries compile and run', async () => {
  for (const q of QUERIES) {
    const rows = await h.run(q);
    assert.ok(Array.isArray(rows), q);
  }
});

test('with a role, the queries compile and run', async () => {
  const roles = (bim.model.roles ?? []).map(r => r.name).filter(n => n !== 'Me');
  for (const role of roles) {
    const hr = await harness(bim, setup, { roles: role });
    for (const q of QUERIES.slice(0, 6)) assert.ok(Array.isArray(await hr.run(q)), `${role}: ${q}`);
  }
});

test('errors carry their codes', async () => {
  const fails = async (dax, code) => {
    await assert.rejects(() => h.run(dax), e => e.name === 'DaxError' && e.code === code, dax);
  };
  await fails('EVALUATE ROW("x", NOSUCHFUNCTION(1))', 'ERROR');
  await fails('EVALUATE ROW("x", [No such measure])', 'SEMANTIC');
  await fails('EVALUATE ROW("x", Sales[Qty])', 'SEMANTIC');
  await fails('EVALUATE ROW("x", SUM(Sales[Qty]', 'SYNTAX');
  // What DAX rejects though the rest of the query could be answered.
  await fails('EVALUATE ROW("x", CALCULATE([Sales Amount], Sales[Qty] > [Sales Amount]))', 'SEMANTIC');
  await fails('EVALUATE ROW("x", SUMX({1, 2}, CALCULATE([Sales Amount], Sales[Qty] = [Value])))', 'SEMANTIC');
  await fails('EVALUATE GROUPBY(Sales, Product[Color], "n", CONCATENATEX(CURRENTGROUP(), Sales[Qty], ","))', 'SEMANTIC');
  await fails('EVALUATE ROW("x", CALCULATE(SUMX(Sales, RELATED(Product[Price])), CROSSFILTER(Sales[ProductKey], Product[ProductKey], None)))', 'SEMANTIC');
  await fails('EVALUATE OFFSET(-1, ALL(Product), ORDERBY(Product[Price]), PARTITIONBY(Category[Category]))', 'SEMANTIC');
  await fails('DEFINE MEASURE Product[Top] = MAXX(Product, Product[Name]) EVALUATE NATURALLEFTOUTERJOIN(SELECTCOLUMNS(Category, "n", [Top]), SELECTCOLUMNS(Product, "n", Product[Name] & ""))', 'SEMANTIC');
});

test('the SQL keeps its shape', async () => {
  const hc = await harness(bim, setup);
  // A subtotal level's sums and counts are read off the detail level's groups: one scan of the
  // sales for both levels.
  const scans = dax => hc.dax.compile(dax).sql.match(/FROM "Sales" AS t/g).length;
  assert.equal(scans(`EVALUATE SUMMARIZECOLUMNS(Customer[City], ROLLUPADDISSUBTOTAL(Product[Color], "t"), "s", [Sales Amount], "a", AVERAGE(Sales[Amount]))`), 1);
  // Aggregates by the same keys whose filters differ on a joined table: one scan, a FILTER each.
  const red = `EVALUATE SUMMARIZECOLUMNS(Customer[City], "r", CALCULATE([Sales Amount], Product[Color] = "Red"), "b", CALCULATE([Sales Amount], Product[Color] = "Blue"))`;
  assert.equal(scans(red), 1);
  assert.match(hc.dax.compile(red).sql, /FILTER \(WHERE|SUM\(CASE WHEN/);
  // A column a condition already keeps blanks out of is compared as it is in the others.
  const range = hc.dax.compile(`EVALUATE CALCULATETABLE(ROW("s", [Sales Amount]), Sales[OrderDate] >= DATE(2024, 1, 1), Sales[OrderDate] <= DATE(2024, 6, 30))`).sql;
  assert.doesNotMatch(range, /"OrderDate" IS NULL|COALESCE\(t\d+\."OrderDate"/);
});

test('totals from the groups answer what their own scans answer', async () => {
  // The same figures written so that nothing is shared (each its own ROW over the filter).
  const shared = await h.run(`EVALUATE SUMMARIZECOLUMNS(Customer[City], ROLLUPADDISSUBTOTAL(Product[Color], "t"), "s", [Sales Amount], "a", AVERAGE(Sales[Amount]), "r", CALCULATE([Sales Amount], Category[Category] = "Clothing"), "share", DIVIDE([Sales Amount], CALCULATE([Sales Amount], ALLSELECTED(Product))))`);
  for (const r of shared) {
    const city = r['Customer[City]'] ?? r.City, color = r['Product[Color]'] ?? r.Color;
    const f = [city == null ? 'ISBLANK(Customer[City])' : `Customer[City] = "${city}"`, ...(r.t ? [] : [color == null ? 'ISBLANK(Product[Color])' : `Product[Color] = "${color}"`])];
    const [one] = await h.run(`EVALUATE CALCULATETABLE(ROW("s", [Sales Amount], "a", AVERAGE(Sales[Amount]), "r", CALCULATE([Sales Amount], Category[Category] = "Clothing"), "all", CALCULATE([Sales Amount], REMOVEFILTERS(Product))), ${f.join(', ')})`);
    const close = (x, y) => (x == null ? y == null : Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)));
    assert.ok(close(r.s, one.s) && close(r.a, one.a) && close(r.r, one.r), JSON.stringify({ r, one }));
    if (r.s != null) assert.ok(close(r.share, one.all ? r.s / one.all : null), JSON.stringify({ r, one }));
  }
});

test('text in arithmetic is its number; TIME carries past 23 hours and 59 minutes; whole numbers are 64 bits', async () => {
  const [r] = await h.run(`EVALUATE ROW("a", "3" * 2, "b", "1" + "2", "c", 10 / "4", "t", HOUR(TIME(27, 0, 0)), "m", MINUTE(TIME(10, 75, 0)), "s", SECOND(TIME(1, 0, 61)))`);
  assert.deepEqual(Object.values(r), [6, 3, 2.5, 3, 15, 1]);
  // A column stored as 32 bits: its product with itself is past them.
  await h.sql(`CREATE TABLE "Sales32" AS SELECT * REPLACE (CAST(100000 AS INTEGER) AS "Qty") FROM "Sales"`);
  const sql = h.dax.compile(`EVALUATE ROW("p", SUMX(Sales, Sales[Qty] * Sales[Qty]))`).sql.replaceAll('"Sales"', '"Sales32"');
  const [p] = await h.sql(sql);
  assert.ok(Object.values(p)[0] >= 1e10);
});

test('DuckDB compares text filters without regard to case', async () => {
  const colors = (await h.sql(`SELECT DISTINCT "Color" FROM "Product" WHERE "Color" IS NOT NULL`)).map(r => r.Color);
  const one = colors[0], other = one === one.toLowerCase() ? one.toUpperCase() : one.toLowerCase();
  assert.notEqual(one, other);
  const n = async f => Object.values((await h.run(`EVALUATE ROW("n", COUNTROWS(CALCULATETABLE(Product, ${f})))`))[0])[0];
  for (const f of [v => `Product[Color] = "${v}"`, v => `Product[Color] IN {"${v}"}`, v => `TREATAS({"${v}"}, Product[Color])`, v => `FILTER(ALL(Product[Color]), Product[Color] == "${v}")`]) {
    assert.ok(await n(f(one)) > 0, f(one));
    assert.equal(await n(f(other)), await n(f(one)), f(other));
  }
  // SEARCH and CONTAINSSTRING are without regard to case by definition.
  const [r] = await h.run(`EVALUATE ROW("s", SEARCH("${other}", "${one}"), "c", CONTAINSSTRING("${one}", "${other}"), "exact", EXACT("${one}", "${other}"))`);
  assert.deepEqual(Object.values(r), [1, true, false]);
});

test('DuckDB word sorting uses the model culture and distinguishes a hyphen on ties', async () => {
  const rows = await h.run(`EVALUATE {"a-2","A1","7","-7","B","\u00c5"} ORDER BY [Value]`);
  assert.deepEqual(rows.map(r => Object.values(r)[0]), ['7', '-7', '\u00c5', 'A1', 'a-2', 'B']);
});

test('a number minus a datetime subtracts its serial value including the time', async () => {
  const [r] = await h.run('EVALUATE ROW("days", 10 - dt"1900-01-01 12:00:00")');
  assert.deepEqual(Object.values(r), [7.5]);
});

test('a date difference is a timestamp until used as a number', async () => {
  const delta = '((DATE(2024,1,2)+0.25)-(DATE(2024,1,1)+0.75))';
  const [r] = await h.run(`EVALUATE ROW("year",YEAR(${delta}),"hour",HOUR(${delta}),"days",1.0*${delta},"abs",ABS(${delta}),"whole",INT(${delta}))`);
  assert.deepEqual(Object.values(r), [1899, 12, 0.5, 0.5, 0]);
});

test('a decisive OR operand guards an invalid comparison without accepting it when needed', async () => {
  const expr = guard => `EVALUATE ROW("v",OR("text">1000,${guard}))`;
  assert.deepEqual(Object.values((await h.run(expr('TRUE()')))[0]), [true]);
  await assert.rejects(h.run(expr('FALSE()')), /comparison operations do not support/);
});

test('VALUES includes the orphan member with or without a fact measure; DISTINCT does not', async () => {
  // Customer 99 has sales and no row in Customer.
  const alone = `EVALUATE VALUES(Customer[City])`;
  const cities = (await h.sql(`SELECT DISTINCT "City" FROM "Customer"`)).map(r => r.City);
  assert.deepEqual(new Set((await h.run(alone)).map(r => Object.values(r)[0])), new Set([...cities, null]));
  assert.deepEqual(new Set((await h.run('EVALUATE DISTINCT(Customer[City])')).map(r => Object.values(r)[0])), new Set(cities));
  // With a fact's measure, the blank row is a value: the sales of the customer it lacks.
  const [blank] = await h.sql(`SELECT SUM(s."Amount") AS s FROM "Sales" s WHERE NOT EXISTS (SELECT 1 FROM "Customer" c WHERE c."CustomerKey" = s."CustomerKey")`);
  const listed = await h.run(`EVALUATE ADDCOLUMNS(VALUES(Customer[City]), "s", [Sales Amount])`);
  assert.equal(listed.length, cities.length + 1);
  assert.deepEqual(listed.filter(r => Object.values(r)[0] == null).map(r => Object.values(r)[1]), [blank.s]);
  // Its sales count in the total, and in the blank group of a measure grouped by city.
  const [all] = await h.run(`EVALUATE ROW("s", [Sales Amount])`);
  const [sum] = await h.sql(`SELECT SUM("Amount") AS s FROM "Sales"`);
  assert.equal(Object.values(all)[0], sum.s);
  const byCity = await h.run(`EVALUATE SUMMARIZECOLUMNS(Customer[City], "s", [Sales Amount])`);
  assert.deepEqual(byCity.filter(r => Object.values(r)[0] == null).map(r => Object.values(r)[1]), [blank.s]);
});

test('orphans: what the caller knows of a relationship\'s keys stands for the test of them', async () => {
  const { createCompiler } = await import('../src/index.js');
  const { tmslToModel } = await import('../formats/tmsl.js');
  const model = tmslToModel(bim);
  const q = `EVALUATE ADDCOLUMNS(VALUES(Customer[City]), "s", [Sales Amount])`;
  const exists = s => (s.match(/EXISTS/g) ?? []).length;
  const base = h.dax.compile(q).sql, rows = sorted(await h.sql(base));
  const asked = [];
  const run = async orphans => { const { sql } = createCompiler(model, { orphans }).compile(q); return { sql, rows: sorted(await h.sql(sql)) }; };
  // Direct Lake: Customer has its blank row whatever the keys (its relationship does not rely on
  // referential integrity), so what the caller knows of them changes no answer, and no test of
  // the keys is in the statement.
  for (const answer of [true, false]) {
    const r = await run(rel => { asked.push(rel); return rel.name === 'sales_customer' ? answer : undefined; });
    assert.deepEqual(r.rows, rows);
    assert.ok(exists(r.sql) <= exists(base), r.sql);
  }
  // The compiler's own statement still answers it: customer 99 is a key Customer lacks.
  const { sql: check, rels } = h.dax.orphanCheck();
  const [row] = await h.sql(check);
  assert.equal(Object.values(row)[rels.findIndex(r => r.key === 'sales_customer|Sales|CustomerKey')], true);
});

test('trailing spaces kept, as Direct Lake keeps them; a value past 32,764 characters read cut there', async () => {
  const { createCompiler } = await import('../src/index.js');
  const { tmslToModel } = await import('../formats/tmsl.js');
  const model = tmslToModel(bim);
  const q = `EVALUATE ROW("n", CALCULATE(COUNTROWS(Product), Product[Color] = "Red"), "l", MAXX(FILTER(VALUES(Product[Color]), Product[Color] = "Red"), LEN(Product[Color])))`;
  const [before] = await h.run(q);
  await h.sql('BEGIN TRANSACTION');
  try {
    await h.sql(`UPDATE "Product" SET "Color" = 'Red  ' WHERE "ProductKey" = (SELECT MIN("ProductKey") FROM "Product" WHERE "Color" = 'Red')`);
    // Trailing spaces alone: the compiler's own statement names no column, and the padded red is
    // another color, as Direct Lake reads it.
    const { sql: check, columns } = h.dax.trailingSpacesCheck();
    const found = async () => { const [row] = await h.sql(check); return columns.filter((c, i) => Object.values(row)[i] === true).map(c => c.key); };
    assert.deepEqual(await found(), []);
    const [stored] = await h.run(q);
    assert.equal(Object.values(stored)[0], Object.values(before)[0] - 1);
    // A value past 32,764 characters: the column is named, and read cut there.
    await h.sql(`UPDATE "Product" SET "Color" = repeat('R', 32800) WHERE "Color" = 'Red  '`);
    assert.deepEqual(await found(), ['Product|Color']);
    const long = `EVALUATE ROW("l", MAXX(VALUES(Product[Color]), LEN(Product[Color])))`;
    const { sql } = createCompiler(model, { trailingSpaces: c => c.key === 'Product|Color' }).compile(long);
    const [cut] = await h.sql(sql);
    assert.equal(Number(Object.values(cut)[0]), 32764);
  } finally { await h.sql('ROLLBACK'); }
  // Each expected error aborts an open DuckDB transaction.
  const tableSource = () => `(SELECT repeat('R', 32800) AS "Color" UNION ALL SELECT 'Red')`;
  for (const opts of [{}, { trailingSpaces: c => c.key === 'Product|Color' }]) {
    const compiler = createCompiler(model, { tableSource, ...opts });
    const sort = expr => h.sql(compiler.compile(`EVALUATE SELECTCOLUMNS(Product, "v", ${expr}) ORDER BY [v]`).sql);
    await sort('LEFT(Product[Color], 32763)');
    await assert.rejects(sort('LEFT(Product[Color], 32764)'), /larger than the page size/);
    if (opts.trailingSpaces) await assert.rejects(sort('Product[Color] & ""'), /larger than the page size/);
  }
});

test('text given as a date is the date it reads as', async () => {
  const [r] = await h.run(`EVALUATE ROW("y", YEAR("2024-03-05"), "m", MONTH("2024-03-05"), "d", DATEDIFF("2024-01-01", "2024-03-05", DAY), "w", WEEKDAY("2024-03-05"), "h", HOUR("2024-03-05 13:45:00"))`);
  assert.deepEqual(Object.values(r), [2024, 3, 64, 3, 13]);
});

test('object-level security: a hidden column is no name; the model still reads it; read from TMSL and Ossie', async () => {
  const { createCompiler } = await import('../src/index.js');
  const { tmslToModel } = await import('../formats/tmsl.js');
  const { tmslToOssie, ossieToTmsl } = await import('../formats/ossie.js');
  const secured = structuredClone(bim);
  secured.model.roles.push({ name: 'NoPrice', tablePermissions: [{ name: 'Product', columnPermissions: [{ name: 'Price', metadataPermission: 'none' }] }] });
  for (const m of [secured, ossieToTmsl(tmslToOssie(secured))]) {
    const c = createCompiler(tmslToModel(m), { roles: 'NoPrice' });
    const fails = dax => assert.throws(() => c.compile(dax), e => e.code === 'SEMANTIC' && /Price/.test(e.message), dax);
    fails('EVALUATE ROW("p", SUM(Product[Price]))');
    fails('EVALUATE ROW("p", SUMX(Product, Product[Price]))');
    fails('EVALUATE ROW("p", SUMX(Product, [Price]))');
    fails('EVALUATE CALCULATETABLE(ROW("s", [Sales Amount]), Product[Price] > 100)');
    // A measure that reads it is no name either.
    assert.throws(() => c.compile('EVALUATE ROW("a", [Avg Price])'), e => e.code === 'SEMANTIC');
    // The rest of the table, and a calculated column computed from it, are there.
    assert.ok(c.compile('EVALUATE SUMMARIZECOLUMNS(Product[Color], Product[PriceBand], "s", [Sales Amount])').sql);
    // Without the role it is all there.
    assert.ok(createCompiler(tmslToModel(m)).compile('EVALUATE ROW("p", SUM(Product[Price]))').sql);
  }
});

test("RANKX's two sides add floating-point values exactly: the same sum wherever the measure is written", async () => {
  const q = `EVALUATE ADDCOLUMNS(VALUES(Product[Color]), "r", RANKX(ALL(Product[Color]), CALCULATE(SUMX(Product, Product[Price] * 1.1))))`;
  const { sql } = h.dax.compile(q);
  assert.match(sql, /DECIMAL\(38,15\)/, sql);
  // A measure outside a RANKX adds up as the engine does.
  assert.doesNotMatch(h.dax.compile(`EVALUATE ADDCOLUMNS(VALUES(Product[Color]), "s", SUMX(Product, Product[Price] * 1.1))`).sql, /DECIMAL\(38,15\)/);
  const ranks = (await h.run(q)).map(r => r.r).sort((a, b) => a - b);
  assert.equal(ranks[0], 1);
  assert.ok(ranks.every(r => r >= 1 && r <= ranks.length));
});

test('dax-sql-duckdb#23: DuckDB date extract, trunc, diff and interval functions cast untyped NULLs', async () => {
  const rows = await h.run(`EVALUATE SELECTCOLUMNS(TOPN(1, Product, Product[ProductKey], ASC),
    "d", DAY(IF(Product[Price] > 0, BLANK())),
    "y", YEAR(IF(Product[Price] > 0, BLANK())),
    "m", MONTH(IF(Product[Price] > 0, BLANK())),
    "q", QUARTER(IF(Product[Price] > 0, BLANK())),
    "h", HOUR(IF(Product[Price] > 0, BLANK())),
    "mi", MINUTE(IF(Product[Price] > 0, BLANK())),
    "s", SECOND(IF(Product[Price] > 0, BLANK())),
    "wd", WEEKDAY(IF(Product[Price] > 0, BLANK())),
    "wn", WEEKNUM(IF(Product[Price] > 0, BLANK())),
    "eo", EOMONTH(IF(Product[Price] > 0, BLANK()), 1),
    "ed", EDATE(IF(Product[Price] > 0, BLANK()), 1),
    "dd", DATEDIFF(IF(Product[Price] > 0, BLANK()), IF(Product[Price] > 0, BLANK()), DAY),
    "dw", DATEDIFF(IF(Product[Price] > 0, BLANK()), IF(Product[Price] > 0, BLANK()), WEEK)
  )`);
  assert.equal(rows.length, 1);
  for (const v of Object.values(rows[0])) assert.equal(v, null);
});

// A fact table's sums and counts by columns of the tables it reaches over many-to-one relationships:
// the answer is a GROUP BY over the joins' rows; a sale whose customer isn't in Customer counts in
// the blank group, Power BI's blank row.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';
import { harness, sorted } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';

let h;
before(async () => { h = await harness(bim, setup); });

test("by a column of a table one join away: grouped by the key first, the blank group too", async () => {
  const q = `EVALUATE SUMMARIZECOLUMNS(Customer[City], "s", [Sales Amount], "q", [Quantity], "o", [Orders])`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  // The blank row: customer 99, with sales and no row in Customer, is in the blank group.
  const want = sorted(await h.sql(`SELECT c."City" AS "City", SUM(s."Amount") AS s, SUM(s."Qty") AS q, COUNT(*) AS o
    FROM "Sales" s LEFT JOIN "Customer" c ON c."CustomerKey" = s."CustomerKey" GROUP BY 1`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
  assert.ok(got.some(r => r[Object.keys(r)[0]] == null), "the blank group");
});

test("by a column two joins away (Sales > Product > Category), and a min and a max", async () => {
  const q = `EVALUATE SUMMARIZECOLUMNS(Category[Category], "s", [Sales Amount], "lo", MIN(Sales[Qty]), "hi", MAX(Sales[Qty]))`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT k."Category", SUM(s."Amount"), MIN(s."Qty"), MAX(s."Qty")
    FROM "Sales" s LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey" LEFT JOIN "Category" k ON k."CategoryKey" = p."CategoryKey" GROUP BY 1`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("a total shares its fact scan with quantity slices in any output position", async () => {
  const slices = [1, 2, 3, 4].map(n => `"q${n}", CALCULATE([Sales Amount], Sales[Qty] = ${n})`);
  const want = sorted(await h.sql(`SELECT City, SUM(Amount) AS total,
    SUM(Amount) FILTER (Qty = 1) AS q1, SUM(Amount) FILTER (Qty = 2) AS q2,
    SUM(Amount) FILTER (Qty = 3) AS q3, SUM(Amount) FILTER (Qty = 4) AS q4
    FROM Sales LEFT JOIN Customer USING (CustomerKey) GROUP BY City`));
  for (const pos of [0, 2, 4]) {
    const measures = slices.slice();
    measures.splice(pos, 0, '"total", [Sales Amount]');
    const q = `EVALUATE SUMMARIZECOLUMNS(Customer[City], ${measures.join(', ')})`;
    const { sql } = h.dax.compile(q);
    const rows = await h.sql(sql);
    assert.equal(Object.keys(rows[0])[pos + 1], 'total');
    assert.deepEqual(sorted(rows.map(({ City, total, q1, q2, q3, q4 }) => ({ City, total, q1, q2, q3, q4 }))), want);
    const [{ explain_value }] = await h.sql(`EXPLAIN (FORMAT JSON) ${sql}`);
    const scans = nodes => nodes.reduce((n, op) => n + Number(/(^|\.)Sales$/i.test(op.extra_info.Table)) + scans(op.children), 0);
    assert.equal(scans(JSON.parse(explain_value)), 1, sql);
  }
});

test("a distinct count is not added up from groups: written as it was", async () => {
  const q = `EVALUATE SUMMARIZECOLUMNS(Product[Color], "c", [Customers])`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT p."Color", COUNT(DISTINCT s."CustomerKey")
    FROM "Sales" s LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey" GROUP BY 1`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("last year's and the year to date's sales by month: each a GROUP BY over a mapping of (month, date)", async () => {
  const q = `EVALUATE SUMMARIZECOLUMNS('Date'[Year], 'Date'[Month], "ly", CALCULATE([Sales Amount], SAMEPERIODLASTYEAR('Date'[Date])), "ytd", TOTALYTD([Sales Amount], 'Date'[Date]))`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT d."Year", d."Month",
      (SELECT SUM(s."Amount") FROM "Sales" s JOIN "Date" x ON x."Date" = s."OrderDate" WHERE x."Year" = d."Year" - 1 AND x."Month" = d."Month") AS ly,
      (SELECT SUM(s."Amount") FROM "Sales" s JOIN "Date" x ON x."Date" = s."OrderDate" WHERE x."Year" = d."Year" AND x."Month" <= d."Month") AS ytd
    FROM (SELECT DISTINCT "Year", "Month" FROM "Date") d WHERE ly IS NOT NULL OR ytd IS NOT NULL`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("a count of no rows stays blank, and a row with none is left out", async () => {
  const q = `EVALUATE ADDCOLUMNS(VALUES(Product[Color]), "n", CALCULATE(COUNTROWS(Sales), Sales[Qty] > 1000))`;
  for (const r of await h.run(q)) assert.equal(r.n, null);
});

test("SUMMARIZE's extension columns: the group's rows are conditions on the scan, not Sales joined to itself", async () => {
  const q = `EVALUATE SUMMARIZE(Sales, 'Date'[Year], Product[Color], "s", [Sales Amount], "all", CALCULATE([Sales Amount], REMOVEFILTERS('Date')))`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT d."Year", p."Color", SUM(s."Amount"), SUM(s."Amount")
    FROM "Sales" s LEFT JOIN "Date" d ON d."Date" = s."OrderDate" LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey" GROUP BY 1, 2`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("a condition on a dimension one join away is the grouped scan's too, as its key IN the rows it keeps", async () => {
  const q = `SELECT "Product"."Color" AS c, AGG("Sales Amount") AS s FROM model WHERE "Customer"."City" IN ('Paris', 'Berlin') GROUP BY ALL`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT p."Color" AS c, SUM(s."Amount") AS s FROM "Sales" s
    LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey" LEFT JOIN "Customer" c ON c."CustomerKey" = s."CustomerKey"
    WHERE c."City" IN ('Paris', 'Berlin') GROUP BY 1`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("a condition a blank passes stays outside the scan: the sale to a customer not in Customer is still in it", async () => {
  const q = `SELECT "Product"."Color" AS c, AGG("Sales Amount") AS s FROM model WHERE "Customer"."City" IS NULL GROUP BY ALL`;
  h.dax.compile(q);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT p."Color" AS c, SUM(s."Amount") AS s FROM "Sales" s
    LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey" LEFT JOIN "Customer" c ON c."CustomerKey" = s."CustomerKey"
    WHERE c."City" IS NULL GROUP BY 1`));
  assert.ok(want.length > 0, "customer 99's sale");
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("segmented dimension CALCULATE sums fuse into one pre-aggregated scan alongside distinct count", async () => {
  const q = `EVALUATE SUMMARIZECOLUMNS(Customer[City],
    "lo", CALCULATE([Sales Amount], Product[Price] < 100),
    "mid", CALCULATE([Sales Amount], Product[Price] >= 100 && Product[Price] <= 500),
    "hi", CALCULATE([Sales Amount], Product[Price] > 500),
    "avg", DIVIDE([Sales Amount], [Customers]))`;
  const { sql } = h.dax.planSql(q, { unnest: true });
  assert.equal((sql.match(/"Sales"/g) ?? []).length, 1, sql);
  const got = sorted(await h.run(q));
  const want = sorted(await h.sql(`SELECT c."City",
      SUM(CASE WHEN COALESCE(p."Price", 0) < 100 THEN s."Amount" END) AS lo,
      SUM(CASE WHEN COALESCE(p."Price", 0) >= 100 AND COALESCE(p."Price", 0) <= 500 THEN s."Amount" END) AS mid,
      SUM(CASE WHEN COALESCE(p."Price", 0) > 500 THEN s."Amount" END) AS hi,
      SUM(s."Amount") * 1.0 / NULLIF(COUNT(DISTINCT s."CustomerKey"), 0) AS avg
    FROM "Sales" s LEFT JOIN "Customer" c ON c."CustomerKey" = s."CustomerKey"
    LEFT JOIN "Product" p ON p."ProductKey" = s."ProductKey" GROUP BY 1`));
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test("shared CTE containing a LATERAL (apply) does not block sharing of fact aggregates that reference it", async () => {
  const q = `DEFINE
    MEASURE Sales[LY] = CALCULATE([Sales Amount], SAMEPERIODLASTYEAR('Date'[Date]))
    MEASURE Sales[LY2] = [LY] + [LY] + CALCULATE([Sales Amount], SAMEPERIODLASTYEAR('Date'[Date]), Product[Color] <> "")
  EVALUATE SUMMARIZECOLUMNS('Date'[Year], 'Date'[Month], "a", [LY], "b", [LY2])`;
  const { sql } = h.dax.planSql(q, { unnest: true });
  assert.ok((sql.match(/FROM\s+"Sales"/g) ?? []).length <= 2, sql);
  const got = sorted(await h.run(q));
  assert.ok(got.length > 0);
});

test("canonicalizeLeftJoins deduplicates independent star-schema dimension LEFT JOIN orders", async () => {
  const fs = await import('node:fs');
  const { createCompiler } = await import('../src/index.js');
  const { tmslToModel } = await import('../formats/tmsl.js');
  const pat = tmslToModel(JSON.parse(fs.readFileSync('conformance/models/patterns/model.bim', 'utf8')));
  const dax = fs.readFileSync('conformance/queries/patterns/adv-round2/adv-r2-cg-ti-py-on-rank-by-metric.dax', 'utf8');
  const { sql } = createCompiler(pat, { dialect: 'polars' }).compile(dax);
  // 1 scan for 2024 + 1 shared scan for 2023 PY (not 2 separate PY scans in different join orders).
  assert.equal((sql.match(/FROM\s+"Sales"/g) ?? []).length, 2, sql);
});

test("polars FORMAT General Number uses Power BI leading-zeros + sig-digits <= 15 rule", async () => {
  const { createCompiler } = await import('../src/index.js');
  const c = createCompiler({ tables: [{ name: 'T', columns: [{ name: 'v', type: 'double' }] }] }, { dialect: 'polars' });
  const { sql } = c.compile(`EVALUATE ROW("a", FORMAT(0.0000123, "General Number"), "b", FORMAT(0.0402808988764045, ""))`);
  assert.match(sql, /'NaN'::float8/);
  assert.match(sql, /> 16\)/);
  assert.doesNotMatch(sql, /BETWEEN -4 AND 14/);
});

test('polars divides a column by one value exactly: the divisor times a 1 of the column\'s', async () => {
  const { createCompiler } = await import('../src/index.js');
  const c = createCompiler({ tables: [{ name: 'T', columns: [{ name: 'v', type: 'double' }] }] }, { dialect: 'polars' });
  assert.match(c.compile('EVALUATE SELECTCOLUMNS(T, "x", T[v] / 10000)').sql, /\/ \(TRY_CAST\(.*\) \* \(1 \+ CAST\(\(\S+ IS NULL\) AS DOUBLE PRECISION\) \* 0\)\)/);
});
test("polars add_microseconds rounds in f64 (no NUMERIC corruption) and double->int uses TRY_CAST", async () => {
  const { createCompiler } = await import('../src/index.js');
  const c = createCompiler({ tables: [{ name: 'T', columns: [{ name: 'd', type: 'datetime' }, { name: 'q', type: 'int' }] }] }, { dialect: 'polars' });
  const { sql } = c.planSql(`EVALUATE SELECTCOLUMNS('T', "dt", 'T'[d] + TIME(0, 5, 0), "k", IF('T'[q] = 0, 1, INT(-1 / 'T'[q])))`, { unnest: true });
  assert.match(sql, /0\.49999999999999994/);
  assert.doesNotMatch(sql, /86400000000[\s\S]{0,80}AS NUMERIC/);
  assert.match(sql, /TRY_CAST\(SIGN\(/);
});

// Two facts at two grains, the finer one read after the coarser one's last day, and grouped by a
// table's columns: DuckDB joined the finer fact whole before the bound dropped its rows (#68).
const grains = keys => ({ name: 'g', tables: [
  { name: 'U', columns: [{ name: 'id', type: 'string', key: true }, { name: 'fuel', type: 'string' }] },
  { name: 'C', columns: [{ name: 'd', type: 'datetime', key: true }] },
  { name: 'Fine', columns: [{ name: 'd', type: 'datetime' }, { name: 'id', type: 'string' }, { name: 'v', type: 'double' }] },
  { name: 'Daily', columns: [{ name: 'd', type: 'datetime', key: keys }, { name: 'id', type: 'string', key: keys }, { name: 'v', type: 'double' }],
    measures: [{ name: 'Total', dax: 'VAR last = CALCULATE(MAX(Daily[d]), ALL(Daily)) RETURN SUM(Daily[v]) + CALCULATE(SUM(Fine[v]), KEEPFILTERS(Fine[d] > last))' }, { name: 'Day', dax: 'SUM(Daily[v])' }] },
], relationships: ['Fine', 'Daily'].flatMap(t => [
  { from: { table: t, column: 'id' }, to: { table: 'U', column: 'id' } },
  { from: { table: t, column: 'd' }, to: { table: 'C', column: 'd' } },
]) });
const grainRows = `
  CREATE TABLE "U" AS SELECT * FROM (VALUES ('a', 'Wind'), ('b', 'Wind'), ('c', 'Coal')) t(id, fuel);
  CREATE TABLE "C" AS SELECT CAST(d AS DATE) AS d FROM range(DATE '2026-01-01', DATE '2026-01-06', INTERVAL 1 DAY) t(d);
  CREATE TABLE "Fine" AS SELECT d, id, 1.0::DOUBLE AS v FROM "C", "U", range(2);
  CREATE TABLE "Daily" AS SELECT d, id, 10.0::DOUBLE AS v FROM "C", "U" WHERE d <= DATE '2026-01-03';`;

test('a bound read off one row is tested where the fact is scanned, on DuckDB', async () => {
  const g = await harness({ model: { tables: [] } }, grainRows);
  const q = 'EVALUATE SUMMARIZECOLUMNS(U[fuel], "t", [Total]) ORDER BY U[fuel]';
  const c = createCompiler(grains(false), { assumeIntegrity: true });
  const { sql } = c.compile(q);
  assert.match(sql, /> COALESCE\(\(SELECT MAX/, sql);
  assert.deepEqual((await g.sql(sql)).map(Object.values), [['Coal', 34], ['Wind', 68]]);
  // Read twice (by unit's fuel, and by day), one definition the engine takes apart no further.
  const twice = createCompiler(grains(false), { assumeIntegrity: true }).compile(`EVALUATE ROW(
    "f", MAXX(VALUES(U[fuel]), [Total]), "d", MAXX(SUMMARIZE(Fine, Fine[d], U[fuel]), [Total]))`).sql;
  assert.match(twice, /MATERIALIZED \(SELECT \* FROM \(SELECT [^()]* FROM "Fine" AS \w+\) AS \w+ WHERE \(COALESCE\(\w+, DATE '1899-12-30'\) > COALESCE\(\(SELECT/, twice);
  assert.equal(twice.match(/> COALESCE\(\(SELECT/g).length, 1, twice);
  assert.deepEqual((await g.sql(twice)).map(Object.values), [[68, 64]]);
  // The plan is every engine's: no scalar subquery in it.
  assert.doesNotMatch(createCompiler(grains(false), { assumeIntegrity: true, dialect: 'polars' }).compile(q).sql, /> COALESCE\(\(SELECT MAX/);
});

test('a fact is not grouped before its joins by its own key, or by tables as fine as it is', async () => {
  const g = await harness({ model: { tables: [] } }, grainRows);
  const q = `EVALUATE SUMMARIZECOLUMNS(Daily[d], "w", CALCULATE([Day], U[fuel] = "Wind"), "t", CALCULATE([Day], U[fuel] <> "Wind")) ORDER BY Daily[d]`;
  const compile = (keys, o = {}) => createCompiler(grains(keys), { assumeIntegrity: true, ...o }).compile(q).sql;
  const groups = sql => (sql.match(/\bGROUP BY\b/g) ?? []).length;
  const rows = fact => ({ tableRows: t => ({ U: 500, C: 4000, Daily: fact })[t.name] });
  const grouped = compile(false), byKey = compile(true);
  assert.ok(groups(byKey) < groups(grouped), byKey);
  assert.equal(compile(false, rows(800_000)), byKey);
  assert.equal(compile(false, rows(100_000_000)), grouped);
  for (const sql of [grouped, byKey]) assert.deepEqual((await g.sql(sql)).map(Object.values), ['01', '02', '03'].map(d => [`2026-01-${d}`, 20, 10]));
});

test("a subtotal's blank date leaves the column's dates dates", async () => {
  const g = await harness({ model: { tables: [] } }, grainRows);
  const { sql } = createCompiler(grains(false), { assumeIntegrity: true }).compile(
    'EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Daily[d], "all"), "t", DIVIDE([Total], [Day]))');
  assert.deepEqual(await g.sql(`SELECT DISTINCT typeof(d) AS t FROM (${sql})`), [{ t: 'DATE' }]);
});

// Text keys and their spellings (#68): joined as stored where the caller knows no two meet by
// ignoring case alone, folded otherwise; factsCheck finds out.
const spelled = { name: 's', tables: [
  { name: 'Dim', columns: [{ name: 'id', type: 'string', key: true }, { name: 'grp', type: 'string' }] },
  { name: 'Fact', columns: [{ name: 'id', type: 'string' }, { name: 'v', type: 'int' }], measures: [{ name: 'V', dax: 'SUM(Fact[v])' }] },
], relationships: [{ name: 'r', from: { table: 'Fact', column: 'id' }, to: { table: 'Dim', column: 'id' } }] };
const REL = 'r|Fact|id', FOLDS = /\b(upper|translate)\(/i;
const DIM = "(SELECT * FROM (VALUES ('A1', 'x'), ('B2', 'y'), ('É3', 'z')) t(id, grp))";
const factOf = (...ids) => `(SELECT * FROM (VALUES ${ids.map((id, i) => `('${id}', ${i + 1})`).join(', ')}) t(id, v))`;
const from = (fact, dim = DIM) => ({ tableSource: t => (t.name === 'Dim' ? dim : fact) });
const factsOf = async (fact, o = {}) => { const f = createCompiler(spelled, { ...from(fact), ...o }).factsCheck(); return f.read((await h.sql(f.sql))[0]); };

test('mixedCase: text keys joined as stored where it is false, with the same answer', async () => {
  const queries = ['EVALUATE SUMMARIZECOLUMNS(Dim[grp], "v", [V])', 'EVALUATE ROW("v", CALCULATE([V], Dim[grp] = "x"))',
    'EVALUATE SELECTCOLUMNS(Fact, "v", Fact[v], "g", RELATED(Dim[grp]))'];
  for (const [ids, mixed] of [[['A1', 'B2', 'A1', 'É3'], false], [['a1', 'B2', 'A1'], true], [['é3', 'B2'], false]]) {
    const fact = factOf(...ids), facts = await factsOf(fact);
    assert.deepEqual(facts.mixedCase, { [REL]: mixed }, ids.join());
    for (const q of queries) {
      const plainSql = createCompiler(spelled, from(fact)).compile(q).sql;
      const c = createCompiler(spelled, { ...from(fact), facts });
      const { sql } = c.compile(q);
      assert.deepEqual(sorted(await h.sql(sql)), sorted(await h.sql(plainSql)), q);
      if (mixed) assert.match(sql, FOLDS);
      else assert.doesNotMatch(sql.replace(/upper\(CAST\(\w+ AS VARCHAR\)\) = 'X'/g, ''), FOLDS, q);
      const late = createCompiler(spelled, { ...from(fact), facts: { orphans: facts.orphans } });
      late.setFacts({ mixedCase: facts.mixedCase });
      assert.equal(late.compile(q).sql, sql);
    }
  }
  // One given that no longer holds is not what the check joins by.
  assert.equal((await factsOf(factOf('a1'), { facts: { mixedCase: { [REL]: false } } })).mixedCase[REL], true);
  // T-SQL's = is its collation's: never checked, nor read.
  const ts = createCompiler(spelled, { dialect: 'tsql' });
  assert.equal(ts.factsCheck().tables.mixedCase, undefined);
  assert.equal(createCompiler(spelled, { dialect: 'tsql', facts: { mixedCase: { [REL]: false } } }).compile(queries[2]).sql, ts.compile(queries[2]).sql);
});

test('mixedCase: the incremental check answers as the full one', async () => {
  const dim2 = DIM.replace("('B2', 'y')", "('B2', 'y'), ('c4', 'w')");
  for (const [was, now, wasDim, nowDim, changes, added] of [
    [['A1'], ['A1', 'a1'], DIM, DIM, { Fact: 'appended', Dim: 'same' }, factOf('a1')],
    [['A1'], ['A1', 'B2'], DIM, DIM, { Fact: 'appended', Dim: 'same' }, factOf('B2')],
    [['a1'], ['a1', 'B2'], DIM, DIM, { Fact: 'appended', Dim: 'same' }, factOf('B2')],
    [['a1', 'Q'], ['a1', 'Q', 'B2'], DIM, dim2, { Fact: 'appended', Dim: 'appended' }, factOf('B2')],
    [['A1', 'C4'], ['A1', 'C4'], DIM, dim2, { Fact: 'same', Dim: 'appended' }, factOf('A1')],
    [['A1'], ['A1'], DIM, DIM, { Fact: 'same', Dim: 'same' }, factOf('A1')],
  ]) {
    const { orphanSample: _a, ...previous } = await factsOf(factOf(...was), from(factOf(...was), wasDim));
    const o = from(factOf(...now), nowDim), { orphanSample: _b, ...want } = await factsOf('', o);
    const f = createCompiler(spelled, o).factsCheck({ previous, changes, rowsAdded: t => (t.name === 'Fact' ? added : nowDim) });
    const { orphanSample: _c, ...got } = f.sql ? f.read((await h.sql(f.sql))[0]) : f.read({});
    assert.deepEqual(got, want, `${was} -> ${now}`);
  }
});

test("ORDER BY a text column: its sort key once for each text, in the order there was", async () => {
  const fact = factOf('b2', "a-1", 'A1', 'É3', 'a1', 'e3', 'B2'), c = createCompiler(spelled, from(fact));
  const { sql } = c.compile('EVALUATE SELECTCOLUMNS(Fact, "id", Fact[id], "v", Fact[v]) ORDER BY [id] DESC, [v]');
  assert.match(sql, /icu_sort_key.*FROM \(SELECT DISTINCT/s);
  const key = createCompiler(spelled).compile('EVALUATE {"a"} ORDER BY [Value]');
  assert.ok(key.sql);
  assert.deepEqual((await h.sql(sql)).map(r => r.id), ['É3', 'e3', 'b2', 'B2', 'a-1', 'A1', 'a1']);
});

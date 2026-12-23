// SQL efficiency & correctness tests capturing the slowest SQLBI Contoso V2 10M query patterns
// (dax-sql-duckdb Contoso 10M p99 = 7.6 s: queries 06, 07, 08, 13, 23, 30, 45, 46, 50, plus
// unmaterialized 2-read fact CTEs across 18 queries).
//
// Each query is checked both:
//   1. For exact correctness against hand-written reference DuckDB SQL on a synthetic Contoso V2
//      fixture (multi-line orders, month-boundary open orders, multi-year new/returning customers,
//      single- vs multi-order repeat customers, TopN, basket overlap, and Pareto).
//   2. For SQL plan efficiency (fact scan counts and CTE materialization under tableRows hints).
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DuckDBInstance } from '@duckdb/node-api';
import { createCompiler } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { QUERIES } from '../conformance/tools/sqlbi/queries.mjs';
import { plain } from './helpers.js';

const bim = JSON.parse(readFileSync(new URL('../conformance/tools/sqlbi/model.bim', import.meta.url), 'utf8'));
const model = tmslToModel(bim);
const queryById = prefix => {
  const q = QUERIES.find(x => x.id.startsWith(prefix));
  if (!q) throw new Error(`SQLBI query not found: ${prefix}`);
  return q;
};

// Realistic Contoso V2 10M table cardinalities (passed by hosts like dax-sql-duckdb).
const CONTOSO_10M_ROWS = {
  sales: 10_000_000,
  customer: 100_000,
  product: 2_517,
  store: 74,
  date: 4_018,
  currencyexchange: 15_000,
};

const compilerPlain = createCompiler(model, { dialect: 'duckdb', orphans: () => false });
const compiler10M = createCompiler(model, {
  dialect: 'duckdb',
  orphans: () => false,
  tableRows: t => CONTOSO_10M_ROWS[t.name.toLowerCase()],
});

const countSalesScans = sql => (sql.match(/FROM\s+["`]sales["`]/g) ?? []).length;
const countDistincts = sql => (sql.match(/COUNT\s*\(\s*DISTINCT\b/gi) ?? []).length;

// Find top-level CTEs that scan "sales" and are read >= 2 times without AS MATERIALIZED.
function unmaterializedFactCtes(sql) {
  const ctes = [...sql.matchAll(/\b(v\d+)\s+AS\s+(MATERIALIZED\s+)?\(/g)].map(m => ({
    name: m[1],
    mat: Boolean(m[2]),
    at: m.index,
  }));
  const bad = [];
  for (let i = 0; i < ctes.length; i++) {
    const cte = ctes[i];
    if (cte.mat) continue;
    const end = i + 1 < ctes.length ? ctes[i + 1].at : sql.indexOf('\nSELECT ', cte.at);
    const body = end > cte.at ? sql.slice(cte.at, end) : sql.slice(cte.at);
    if (!/FROM\s+"sales"/.test(body)) continue;
    const refs = (sql.match(new RegExp(`\\bFROM\\s+${cte.name}\\b`, 'g')) ?? []).length;
    if (refs >= 2) bad.push({ name: cte.name, refs });
  }
  return bad;
}

// Synthetic Contoso V2 dataset exercising every edge case in the slow SQLBI patterns.
const SETUP_SQL = `
CREATE TABLE "date" AS
SELECT
  d::DATE AS "Date",
  strftime(d, '%Y%m%d') AS "DateKey",
  year(d)::BIGINT AS "Year",
  year(d) || 'Q' || quarter(d) AS "YearQuarter",
  (year(d) * 10 + quarter(d))::BIGINT AS "YearQuarterNumber",
  'Q' || quarter(d) AS "Quarter",
  strftime(d, '%B %Y') AS "YearMonth",
  strftime(d, '%b %Y') AS "YearMonthShort",
  (year(d) * 100 + month(d))::BIGINT AS "YearMonthNumber",
  strftime(d, '%B') AS "Month",
  strftime(d, '%b') AS "MonthShort",
  month(d)::BIGINT AS "MonthNumber",
  strftime(d, '%A') AS "DayofWeek",
  strftime(d, '%a') AS "DayofWeekShort",
  (dayofweek(d) + 1)::BIGINT AS "DayofWeekNumber",
  CASE WHEN dayofweek(d) IN (0, 6) THEN 0 ELSE 1 END::BIGINT AS "WorkingDay",
  CASE WHEN dayofweek(d) IN (0, 6) THEN 0 ELSE 1 END::BIGINT AS "WorkingDayNumber"
FROM generate_series(DATE '2018-01-01', DATE '2020-12-31', INTERVAL 1 DAY) t(d);

CREATE TABLE "product" (
  "ProductKey" BIGINT, "ProductCode" VARCHAR, "ProductName" VARCHAR, "Manufacturer" VARCHAR,
  "Brand" VARCHAR, "Color" VARCHAR, "WeightUnit" VARCHAR, "Weight" DOUBLE,
  "Cost" DOUBLE, "Price" DOUBLE, "CategoryKey" BIGINT, "CategoryName" VARCHAR,
  "SubCategoryKey" BIGINT, "SubCategoryName" VARCHAR
);
INSERT INTO "product" VALUES
  (1, 'P1', 'Speaker A',  'Contoso',  'Contoso',  'Black',  'kg', 1.0,  50.0,  100.0, 1, 'Audio',       11, 'Speakers'),
  (2, 'P2', 'Headset B',  'Contoso',  'Contoso',  'Silver', 'kg', 0.5,  80.0,  200.0, 1, 'Audio',       12, 'Headsets'),
  (3, 'P3', 'Laptop C',   'Fabrikam', 'Fabrikam', 'Black',  'kg', 2.0, 400.0,  900.0, 2, 'Computers',   21, 'Laptops'),
  (4, 'P4', 'Desktop D',  'Fabrikam', 'Fabrikam', 'Blue',   'kg', 5.0, 600.0, 1200.0, 2, 'Computers',   22, 'Desktops'),
  (5, 'P5', 'Phone E',    'Litware',  'Litware',  'Black',  'kg', 0.2, 200.0,  500.0, 3, 'Cell phones', 31, 'Smartphones'),
  (6, 'P6', 'Phone F',    'Litware',  'Litware',  'Silver', 'kg', 0.2, 120.0,  300.0, 3, 'Cell phones', 31, 'Smartphones');

CREATE TABLE "customer" (
  "CustomerKey" BIGINT, "GeoAreaKey" BIGINT, "Continent" VARCHAR, "Gender" VARCHAR,
  "GivenName" VARCHAR, "Surname" VARCHAR, "City" VARCHAR, "State" VARCHAR, "StateFull" VARCHAR,
  "Country" VARCHAR, "CountryFull" VARCHAR, "Age" BIGINT, "Occupation" VARCHAR, "Company" VARCHAR
);
INSERT INTO "customer" VALUES
  (1, 1, 'Europe',        'F', 'Alice', 'A', 'Paris',  'IDF', 'Ile-de-France', 'FR', 'France',        28, 'Eng', 'Co1'),
  (2, 1, 'Europe',        'M', 'Bob',   'B', 'Berlin', 'BE',  'Berlin',        'DE', 'Germany',       42, 'Mgr', 'Co2'),
  (3, 2, 'North America', 'F', 'Carol', 'C', 'NYC',    'NY',  'New York',      'US', 'United States', 35, 'Dev', 'Co3'),
  (4, 2, 'North America', 'M', 'Dan',   'D', 'Austin', 'TX',  'Texas',         'US', 'United States', 55, 'Ops', 'Co4'),
  (5, 3, 'Asia',          'F', 'Eve',   'E', 'Tokyo',  'TK',  'Tokyo',         'JP', 'Japan',         31, 'PM',  'Co5');

CREATE TABLE "store" (
  "StoreKey" BIGINT, "StoreCode" BIGINT, "CountryCode" VARCHAR, "CountryName" VARCHAR,
  "State" VARCHAR, "OpenDate" DATE, "CloseDate" DATE, "Description" VARCHAR,
  "SquareMeters" BIGINT, "Status" VARCHAR
);
INSERT INTO "store" VALUES
  (1, 101, 'FR', 'France',        'IDF', DATE '2015-01-01', NULL, 'Paris Flagship',  500, 'Open'),
  (2, 102, 'US', 'United States', 'NY',  DATE '2019-06-01', NULL, 'NYC Store',       800, 'Open');

CREATE TABLE "currencyexchange" (
  "Date" DATE, "FromCurrency" VARCHAR, "ToCurrency" VARCHAR, "Exchange" DOUBLE
);
INSERT INTO "currencyexchange" VALUES
  (DATE '2018-01-15', 'USD', 'USD', 1.0),
  (DATE '2019-01-15', 'USD', 'USD', 1.0);

-- Multi-line orders (same OrderKey with multiple LineNumbers), open orders crossing month ends,
-- single-order customers (2, 5) vs multi-order customers (1, 3, 4), and multi-year returning customers.
CREATE TABLE "sales" (
  "OrderKey" BIGINT, "LineNumber" BIGINT, "OrderDate" DATE, "DeliveryDate" DATE,
  "CustomerKey" BIGINT, "StoreKey" BIGINT, "ProductKey" BIGINT,
  "Quantity" BIGINT, "UnitPrice" DOUBLE, "NetPrice" DOUBLE, "UnitCost" DOUBLE,
  "CurrencyCode" VARCHAR, "ExchangeRate" DOUBLE
);
INSERT INTO "sales" VALUES
  -- 2018: Cust 1 (Europe) Order 1001 spans Jan->Feb (2 lines), Order 1002 in Mar
  (1001, 1, DATE '2018-01-25', DATE '2018-02-05', 1, 1, 1, 2,  100.0,  100.0,  50.0, 'USD', 1.0),
  (1001, 2, DATE '2018-01-25', DATE '2018-02-05', 1, 1, 3, 1,  900.0,  900.0, 400.0, 'USD', 1.0),
  (1002, 1, DATE '2018-03-10', DATE '2018-03-15', 1, 1, 5, 1,  500.0,  500.0, 200.0, 'USD', 1.0),
  -- 2018: Cust 3 (NA) Order 1003 spans Dec 2018 -> Jan 2019
  (1003, 1, DATE '2018-12-20', DATE '2019-01-10', 3, 2, 3, 2,  900.0,  900.0, 400.0, 'USD', 1.0),
  (1003, 2, DATE '2018-12-20', DATE '2019-01-10', 3, 2, 4, 1, 1200.0, 1200.0, 600.0, 'USD', 1.0),
  -- 2019: Cust 1 (returning Europe) Order 1004, Cust 2 (new single-order Europe) Order 1005
  (1004, 1, DATE '2019-02-14', DATE '2019-03-02', 1, 1, 2, 3,  200.0,  200.0,  80.0, 'USD', 1.0),
  (1005, 1, DATE '2019-04-01', DATE '2019-04-05', 2, 1, 1, 1,  100.0,  100.0,  50.0, 'USD', 1.0),
  -- 2019: Cust 3 (returning NA) Order 1006, Cust 4 (new NA) Orders 1007 & 1008
  (1006, 1, DATE '2019-05-20', DATE '2019-06-05', 3, 2, 1, 1,  100.0,  100.0,  50.0, 'USD', 1.0),
  (1007, 1, DATE '2019-07-01', DATE '2019-07-04', 4, 2, 5, 2,  500.0,  500.0, 200.0, 'USD', 1.0),
  (1008, 1, DATE '2019-08-15', DATE '2019-08-20', 4, 2, 6, 4,  300.0,  300.0, 120.0, 'USD', 1.0),
  -- 2020: Cust 4 (returning NA) Order 1009, Cust 5 (new single-order Asia) Order 1010
  (1009, 1, DATE '2020-01-10', DATE '2020-01-18', 4, 2, 4, 1, 1200.0, 1200.0, 600.0, 'USD', 1.0),
  (1010, 1, DATE '2020-02-25', DATE '2020-03-05', 5, 2, 2, 5,  200.0,  200.0,  80.0, 'USD', 1.0);
`;

let db, con;
before(async () => {
  db = await DuckDBInstance.create(':memory:');
  con = await db.connect();
  await con.run(SETUP_SQL);
});
after(() => {
  con?.closeSync?.();
  db?.closeSync?.();
});

async function runSql(sql) {
  const r = await con.runAndReadAll(sql);
  return r.getRowObjectsJS().map(plain);
}

async function runDax(compiler, dax) {
  const { sql } = compiler.compile(dax);
  return { sql, rows: await runSql(sql) };
}

// ---------------------------------------------------------------------------
// 1. Correctness baselines on the synthetic Contoso V2 fixture
// ---------------------------------------------------------------------------

test('correctness: 06-events-in-progress-open-orders matches hand-written DuckDB SQL', async () => {
  const q = queryById('06-');
  const { rows: got } = await runDax(compiler10M, q.dax);
  const want = await runSql(`
    WITH months AS (
      SELECT "Year", "MonthNumber", MAX("Date") AS month_end
      FROM "date" GROUP BY 1, 2
    ),
    ord AS (
      SELECT d."Year", d."MonthNumber", COUNT(DISTINCT s."OrderKey")::BIGINT AS "Orders"
      FROM "sales" s JOIN "date" d ON d."Date" = s."OrderDate"
      GROUP BY 1, 2
    ),
    open_ord AS (
      SELECT m."Year", m."MonthNumber", COUNT(DISTINCT s."OrderKey")::BIGINT AS "OpenOrders"
      FROM months m
      JOIN "sales" s ON s."OrderDate" <= m.month_end AND s."DeliveryDate" > m.month_end
      GROUP BY 1, 2
    )
    SELECT m."Year", m."MonthNumber", o."Orders", op."OpenOrders"
    FROM months m
    LEFT JOIN ord o USING ("Year", "MonthNumber")
    LEFT JOIN open_ord op USING ("Year", "MonthNumber")
    WHERE o."Orders" IS NOT NULL OR op."OpenOrders" IS NOT NULL
    ORDER BY 1, 2
  `);
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
  // Sanity: month-spanning orders (1001 in 2018-01, 1003 in 2018-12, 1004 in 2019-02, 1006 in 2019-05, 1010 in 2020-02)
  assert.ok(got.some(r => r.Year === 2018 && r.MonthNumber === 1 && r.OpenOrders === 1));
  assert.ok(got.some(r => r.Year === 2018 && r.MonthNumber === 12 && r.OpenOrders === 1));
});

test('correctness: 08-new-and-returning-by-continent matches hand-written DuckDB SQL', async () => {
  const q = queryById('08-');
  const { rows: got } = await runDax(compiler10M, q.dax);
  const want = await runSql(`
    WITH cust_year AS (
      SELECT DISTINCT c."Continent", d."Year", s."CustomerKey"
      FROM "sales" s
      JOIN "customer" c USING ("CustomerKey")
      JOIN "date" d ON d."Date" = s."OrderDate"
    ),
    first_year AS (
      SELECT "Continent", "CustomerKey", MIN("Year") AS first_yr
      FROM cust_year GROUP BY 1, 2
    )
    SELECT cy."Continent", cy."Year",
      COUNT(*)::BIGINT AS "Active",
      NULLIF(COUNT(*) FILTER (WHERE cy."Year" = fy.first_yr), 0)::BIGINT AS "New",
      NULLIF(COUNT(*) FILTER (WHERE cy."Year" > fy.first_yr), 0)::BIGINT AS "Returning"
    FROM cust_year cy
    JOIN first_year fy USING ("Continent", "CustomerKey")
    GROUP BY 1, 2
    ORDER BY cy."Year", cy."Continent"
  `);
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test('correctness: 23-repeat-purchase-frequency matches hand-written DuckDB SQL', async () => {
  const q = queryById('23-');
  const { rows: got } = await runDax(compiler10M, q.dax);
  const want = await runSql(`
    WITH co AS (
      SELECT c."Continent", s."CustomerKey", COUNT(DISTINCT s."OrderKey") AS orders
      FROM "sales" s JOIN "customer" c USING ("CustomerKey")
      GROUP BY 1, 2
    )
    SELECT "Continent",
      NULLIF(COUNT(*) FILTER (WHERE orders = 1), 0)::BIGINT AS "OneOrder",
      NULLIF(COUNT(*) FILTER (WHERE orders > 1), 0)::BIGINT AS "MultiOrder",
      (NULLIF(COUNT(*) FILTER (WHERE orders > 1), 0)::DOUBLE / COUNT(*)) AS "RepeatShare"
    FROM co
    GROUP BY 1
    ORDER BY 1
  `);
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test('correctness: 45-top-category-per-continent-selectedvalue matches hand-written DuckDB SQL', async () => {
  const q = queryById('45-');
  const { rows: got } = await runDax(compiler10M, q.dax);
  const want = await runSql(`
    WITH cat AS (
      SELECT c."Continent", p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS sales
      FROM "sales" s
      JOIN "customer" c USING ("CustomerKey")
      JOIN "product" p USING ("ProductKey")
      GROUP BY 1, 2
    ),
    ranked AS (
      SELECT *, ROW_NUMBER() OVER (PARTITION BY "Continent" ORDER BY sales DESC, "CategoryName" ASC) AS rn,
        SUM(sales) OVER (PARTITION BY "Continent") AS total_sales
      FROM cat
    )
    SELECT "Continent", total_sales AS "TotalSales", "CategoryName" AS "TopCategory", sales AS "TopCatSales"
    FROM ranked WHERE rn = 1
    ORDER BY 1
  `);
  assert.deepEqual(got.map(Object.values), want.map(Object.values));
});

test('correctness: 13 & 46 basket queries and 50 Pareto query match hand-written DuckDB SQL', async () => {
  const { rows: got13 } = await runDax(compiler10M, queryById('13-').dax);
  const want13 = await runSql(`
    WITH cc AS (
      SELECT DISTINCT p."CategoryName", s."CustomerKey"
      FROM "sales" s JOIN "product" p USING ("ProductKey")
    ),
    audio AS (SELECT "CustomerKey" FROM cc WHERE "CategoryName" = 'Audio')
    SELECT cc."CategoryName",
      COUNT(*)::BIGINT AS "Customers",
      NULLIF(COUNT(*) FILTER (WHERE cc."CustomerKey" IN (SELECT "CustomerKey" FROM audio)), 0)::BIGINT AS "AlsoBoughtAudio"
    FROM cc GROUP BY 1 ORDER BY 1
  `);
  assert.deepEqual(got13.map(Object.values), want13.map(Object.values));

  const { rows: got46 } = await runDax(compiler10M, queryById('46-').dax);
  const want46 = await runSql(`
    WITH cc AS (
      SELECT DISTINCT p."CategoryName", s."CustomerKey"
      FROM "sales" s JOIN "product" p USING ("ProductKey")
    ),
    a AS (SELECT "CustomerKey" FROM cc WHERE "CategoryName" = 'Audio'),
    c AS (SELECT "CustomerKey" FROM cc WHERE "CategoryName" = 'Computers'),
    p AS (SELECT "CustomerKey" FROM cc WHERE "CategoryName" = 'Cell phones')
    SELECT
      (SELECT COUNT(*)::BIGINT FROM a) AS "Audio",
      (SELECT COUNT(*)::BIGINT FROM c) AS "Computers",
      (SELECT COUNT(*)::BIGINT FROM (SELECT * FROM a INTERSECT SELECT * FROM c)) AS "AudioAndComputers",
      (SELECT COUNT(*)::BIGINT FROM (SELECT * FROM a INTERSECT SELECT * FROM c INTERSECT SELECT * FROM p)) AS "AllThree"
  `);
  assert.deepEqual(got46.map(Object.values), want46.map(Object.values));

  const { rows: got50 } = await runDax(compiler10M, queryById('50-').dax);
  const want50 = await runSql(`
    WITH ps AS (
      SELECT p."CategoryName", s."ProductKey", SUM(s."Quantity" * s."NetPrice") AS sales
      FROM "sales" s JOIN "product" p USING ("ProductKey")
      GROUP BY 1, 2
    ),
    cat AS (
      SELECT "CategoryName", COUNT(*) AS prods, GREATEST(1, FLOOR(COUNT(*) * 0.2)::BIGINT) AS n, SUM(sales) AS tot
      FROM ps GROUP BY 1
    ),
    ranked AS (
      SELECT ps.*, cat.prods, cat.n, cat.tot,
        ROW_NUMBER() OVER (PARTITION BY ps."CategoryName" ORDER BY ps.sales DESC) AS rn
      FROM ps JOIN cat USING ("CategoryName")
    )
    SELECT "CategoryName", MAX(prods)::BIGINT AS "TotalProducts",
      SUM(sales) FILTER (WHERE rn <= n) AS "Top20PctSales",
      SUM(sales) FILTER (WHERE rn <= n) / MAX(tot) AS "Top20PctShare"
    FROM ranked GROUP BY 1 ORDER BY 1
  `);
  assert.deepEqual(got50.map(Object.values), want50.map(Object.values));
});

// ---------------------------------------------------------------------------
// 2. Regression guards for already-optimal 1-scan SQLBI queries
// ---------------------------------------------------------------------------

test('guard: 02, 24, and 47 stay at 1 scan of "sales"', () => {
  for (const prefix of ['02-', '24-', '47-']) {
    const q = queryById(prefix);
    const { sql } = compiler10M.compile(q.dax);
    assert.equal(countSalesScans(sql), 1, `${q.id} regressed to ${countSalesScans(sql)} scans of "sales"`);
  }
});

// ---------------------------------------------------------------------------
// 3. Efficiency tests capturing the bad Contoso 10M query plans
// ---------------------------------------------------------------------------

test('efficiency: multi-read CTEs scanning a large fact table (10M "sales") must emit AS MATERIALIZED', () => {
  const offenders = [];
  for (const q of QUERIES) {
    const { sql } = compiler10M.compile(q.dax);
    const bad = unmaterializedFactCtes(sql);
    if (bad.length) offenders.push(`${q.id}: ${bad.map(b => `${b.name}(refs=${b.refs})`).join(', ')}`);
  }
  assert.deepEqual(offenders, [], `multi-read fact CTEs missing AS MATERIALIZED:\n  ${offenders.join('\n  ')}`);
});

test('efficiency: 08-new-and-returning-by-continent must not regress scan count under tableRows and should scan "sales" <= 2 times', () => {
  const q = queryById('08-');
  const plainScans = countSalesScans(compilerPlain.compile(q.dax).sql);
  const hintedScans = countSalesScans(compiler10M.compile(q.dax).sql);
  assert.ok(hintedScans <= plainScans, `tableRows regressed 08 from ${plainScans} to ${hintedScans} scans of "sales"`);
  assert.ok(hintedScans <= 2, `08 scans "sales" ${hintedScans} times (target <= 2)`);
});

test('efficiency: 07-new-and-returning-customers-by-year should scan "sales" <= 2 times', () => {
  const q = queryById('07-');
  const scans = countSalesScans(compiler10M.compile(q.dax).sql);
  assert.ok(scans <= 2, `07 scans "sales" ${scans} times (target <= 2)`);
});

test('efficiency: 23-repeat-purchase-frequency should fuse sibling FILTER(VALUES(CustomerKey), [Orders] ...) subqueries', () => {
  const q = queryById('23-');
  const { sql } = compiler10M.compile(q.dax);
  const scans = countSalesScans(sql);
  const cds = countDistincts(sql);
  assert.ok(scans <= 2, `23 scans "sales" ${scans} times (target <= 2; sibling [Orders]=1 and [Orders]>1 are not fused)`);
  assert.ok(cds <= 2, `23 emits ${cds} COUNT(DISTINCT ...) aggregates (target <= 2)`);
});

test('efficiency: 45-top-category-per-continent-selectedvalue should share the (Continent, CategoryName) sales scan (<= 1 scan)', () => {
  const q = queryById('45-');
  const scans = countSalesScans(compiler10M.compile(q.dax).sql);
  assert.ok(scans <= 1, `45 scans "sales" ${scans} times for 24 (Continent, CategoryName) sums (target <= 1)`);
});

test('efficiency: 50-pareto-80pct-product-count-by-category should share the product sales scan (<= 2 scans)', () => {
  const q = queryById('50-');
  const scans = countSalesScans(compiler10M.compile(q.dax).sql);
  assert.ok(scans <= 2, `50 scans "sales" ${scans} times (target <= 2)`);
});

test('efficiency: 13 & 46 basket cross-sell queries should share the (CustomerKey, CategoryName) scan (<= 1 scan)', () => {
  for (const prefix of ['13-', '46-']) {
    const q = queryById(prefix);
    const scans = countSalesScans(compiler10M.compile(q.dax).sql);
    assert.ok(scans <= 1, `${q.id} scans "sales" ${scans} times (target <= 1)`);
  }
});

test('efficiency: 06-events-in-progress-open-orders should deduplicate (OrderKey, OrderDate, DeliveryDate) before the non-equi date range join', () => {
  const q = queryById('06-');
  const { sql } = compiler10M.compile(q.dax);
  // Look for a DISTINCT or GROUP BY over OrderKey/OrderDate/DeliveryDate inside the open-orders subquery
  // before the <= / > inequality comparison against month-end date.
  const openOrdersScan = /SELECT\s+DISTINCT[^;]*?"OrderKey"[^;]*?"OrderDate"[^;]*?"DeliveryDate"|GROUP\s+BY[^;]*?"OrderKey"/i.test(sql);
  assert.ok(openOrdersScan, `06 joins all raw 10M order lines into the 116-month inequality join before deduplicating OrderKey:\n${sql}`);
});

// ---------------------------------------------------------------------------
// 4. General relational-algebra efficiency tests closing the hand-SQL floor gap
// ---------------------------------------------------------------------------

test('efficiency: functional-dependency join deferral pushes GROUP BY below many-to-one LEFT JOIN on FK (24)', () => {
  const q = queryById('24-');
  const { sql } = compiler10M.compile(q.dax);
  // CustomerKey is the PK of "customer", so GROUP BY CustomerKey should run directly over "sales"
  // BEFORE LEFT JOIN "customer" (no LEFT JOIN "customer" inside the 10M "sales" GROUP BY).
  const joinsCustomerBeforeAgg = /FROM\s+\(SELECT[^()]+FROM\s+"sales"[^)]*\)\s+AS\s+\w+\s+LEFT\s+JOIN\s+\(SELECT[^()]+FROM\s+"customer"/i.test(sql);
  assert.ok(!joinsCustomerBeforeAgg, `24 joins 10M "sales" to "customer" BEFORE GROUP BY CustomerKey:\n${sql}`);
});

test('efficiency: non-null COALESCE simplification strips COALESCE(col, sentinel) when col IS NOT NULL (41)', () => {
  const q = queryById('41-');
  const { sql } = compiler10M.compile(q.dax);
  // With orphans=false, DATESBETWEEN emits OrderDate IS NOT NULL alongside COALESCE(OrderDate, DATE '1899-12-30') >= ...
  // Stripping the redundant COALESCE restores Parquet/Iceberg row-group min/max pushdown.
  assert.ok(!/COALESCE\(_c\d+,\s*DATE\s+'1899-12-30'\)/i.test(sql), `41 still wraps OrderDate in COALESCE despite IS NOT NULL:\n${sql}`);
});

test('efficiency: GROUP BY K acts as DISTINCT(K) provider so 23 scans "sales" once (<= 1 scan)', () => {
  const q = queryById('23-');
  const { sql } = compiler10M.compile(q.dax);
  const scans = countSalesScans(sql);
  assert.ok(scans <= 1, `23 scans "sales" ${scans} times (target <= 1; Active Customers should reuse GROUP BY CustomerKey)`);
  // Also should not join 10M "sales" to "customer" before grouping by CustomerKey.
  const joinsCustomerBeforeAgg = /FROM\s+\(SELECT[^()]+FROM\s+"sales"[^)]*\)\s+AS\s+\w+\s+LEFT\s+JOIN\s+\(SELECT[^()]+FROM\s+"customer"/i.test(sql);
  assert.ok(!joinsCustomerBeforeAgg, `23 joins 10M "sales" to "customer" before GROUP BY CustomerKey:\n${sql}`);
});

test('efficiency: closed DISTINCT scan reuse and DISTINCT+MIN merge give 1 scan of "sales" for 06, 07, and 08', () => {
  for (const prefix of ['06-', '07-', '08-']) {
    const q = queryById(prefix);
    const { sql } = compiler10M.compile(q.dax);
    const scans = countSalesScans(sql);
    assert.ok(scans <= 1, `${q.id} scans "sales" ${scans} times (target <= 1)`);
  }
  // 08 must also defer the "customer" LEFT JOIN above the 10M sales grouping/distinct.
  const sql08 = compiler10M.compile(queryById('08-').dax).sql;
  const joinsCustomerBeforeAgg = /FROM\s+\(SELECT[^()]+FROM\s+"sales"[^)]*\)\s+AS\s+\w+\s+LEFT\s+JOIN\s+\(SELECT[^()]+FROM\s+"customer"/i.test(sql08);
  assert.ok(!joinsCustomerBeforeAgg, `08 joins 10M "sales" to "customer" before GROUP BY CustomerKey:\n${sql08}`);
});

// ---------------------------------------------------------------------------
// 5. Pathological SQL elimination tests (pushdown, fan-out, unnest, window frames)
// ---------------------------------------------------------------------------

test('efficiency: post-rollup outer+pushdown filters "product" before joining "sales" in 46 and deduplicates CTEs in 09', () => {
  for (const dialect of ['duckdb', 'tsql', 'polars']) {
    const c = createCompiler(model, { dialect, orphans: () => false });
    const sql46 = c.compile(queryById('46-').dax).sql;
    assert.equal(countSalesScans(sql46), 1, `46 [${dialect}] should scan "sales" once`);
    // Product dimension must be filtered inside an INNER JOIN subquery before hitting "sales".
    assert.match(sql46, /\bJOIN\s+\(SELECT\s+\*\s+FROM\s+\(SELECT[^()]+FROM\s+"product"[^)]*\)\s+AS\s+\w+\s+WHERE\b/i,
      `46 [${dialect}] did not push CategoryName filter onto "product" before joining "sales":\n${sql46}`);
  }
  const ts = createCompiler(model, { dialect: 'tsql', orphans: () => false });
  const sql09 = ts.compile(queryById('09-').dax).sql;
  // Duplicate CategoryName sales CTEs collapse to one single-statement WITH (no Fabric #temp DDL overhead).
  assert.equal((sql09.match(/FROM\s+"product"/g) ?? []).length, 2, `09 [tsql] duplicated CategoryName CTE:\n${sql09}`);
  assert.doesNotMatch(sql09, /SELECT \* INTO #v\d+_/i, `09 [tsql] should stay single WITH below INLINE:\n${sql09}`);
  // Default mode (no orphans hint): Polars 46 & 40 fold impossible blank-row EXISTS and use regex-free OCTET_LENGTH=LENGTH ASCII equality.
  const plDef = createCompiler(model, { dialect: 'polars' });
  const pl46 = plDef.planSql(queryById('46-').dax, { unnest: true }).sql;
  assert.equal(countSalesScans(pl46), 1, `46 [polars default] should scan "sales" once:\n${pl46}`);
  assert.doesNotMatch(pl46, /REGEXP_REPLACE|EXISTS/i, `46 [polars default] should eliminate REGEXP_REPLACE and impossible EXISTS:\n${pl46}`);
  const pl40 = plDef.planSql(queryById('40-').dax, { unnest: true }).sql;
  assert.doesNotMatch(pl40, /REGEXP_REPLACE|EXISTS/i, `40 [polars default] should eliminate REGEXP_REPLACE and impossible EXISTS:\n${pl40}`);
  // Default mode: 07 & 08 strip redundant date self-join and merge DISTINCT + MIN(Date) into one sales work scan.
  const dkDef = createCompiler(model, { dialect: 'duckdb' });
  const dk07 = dkDef.compile(queryById('07-').dax).sql;
  assert.equal(countSalesScans(dk07), 3, `07 [duckdb default] should have only 1 work scan + 2 orphan checks (3 total):\n${dk07}`);
  // Default mode: 23 pushes DISTINCT(CustomerKey) below LEFT JOIN customer and replaces COUNT(DISTINCT) with COUNT.
  const dk23 = dkDef.compile(queryById('23-').dax).sql;
  assert.match(dk23, /FROM\s+\(SELECT\s+DISTINCT\s+t\d+\."CustomerKey"\s+AS\s+\w+\s+FROM\s+"sales"/i,
    `23 [duckdb default] should push DISTINCT(CustomerKey) below LEFT JOIN customer:\n${dk23}`);
  // Default mode: 25 & 41 keep selective date filters pushed onto sales (do not drop WHERE into full scan).
  const dk41 = dkDef.compile(queryById('41-').dax).sql;
  assert.match(dk41, /FROM\s+"sales"[^)]*\)\s+AS\s+\w+\s+JOIN\s+\(SELECT\s+DISTINCT\b/i,
    `41 [duckdb default] should push DATESBETWEEN filter onto sales:\n${dk41}`);
});

test('efficiency: 16 rollup fuses PY Sales and collapses into single-pass GROUPING SETS across all 4 dialects', () => {
  const q16 = queryById('16-');
  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    // Test default mode (no orphans hint, matching sqlbi/run.mjs)
    const c = createCompiler(model, { dialect });
    const { sql } = c.compile(q16.dax);
    assert.equal(countSalesScans(sql), 1, `16 [${dialect}] scans "sales" ${countSalesScans(sql)} times (target 1)`);
    assert.match(sql, /GROUP BY GROUPING SETS/i, `16 [${dialect}] should collapse rollup UNION ALL into GROUPING SETS:\n${sql}`);
  }
  // Without tableRows, 2-FK belowJoins must still pre-aggregate 40 and 25 before dimension joins.
  const sp = createCompiler(model, { dialect: 'sparksql' });
  const sql40 = sp.compile(queryById('40-').dax).sql;
  assert.match(sql40, /FROM\s+\(SELECT[^()]+FROM\s+`sales`[^)]*\)\s+AS\s+\w+\s+GROUP\s+BY\s+_c\d+,\s*_c\d+/i,
    `40 [sparksql] lost 2-FK belowJoins pre-aggregation:\n${sql40}`);
});

test('efficiency: 23, 20, and 47 eliminate nested LATERAL, PK DISTINCT, stacked GROUP BY, and redundant FD string join keys', () => {
  const ts = createCompiler(model, { dialect: 'tsql', orphans: () => false });
  for (const prefix of ['23-', '20-', '47-']) {
    const q = queryById(prefix);
    const dkSql = compiler10M.compile(q.dax).sql;
    assert.doesNotMatch(dkSql, /\bLATERAL\b/i, `${q.id} [duckdb] still emits nested LATERAL:\n${dkSql}`);
    assert.doesNotMatch(dkSql, /SELECT\s+DISTINCT\s+(?:\*\s+FROM\s+\(SELECT\s+)?[^()]*"CustomerKey"/i, `${q.id} [duckdb] runs redundant DISTINCT over PK CustomerKey:\n${dkSql}`);
    assert.doesNotMatch(dkSql, /GROUP\s+BY\s+_c\d+\)\s+AS\s+\w+\s+GROUP\s+BY\s+_c\d+/i, `${q.id} [duckdb] emits stacked identical GROUP BY:\n${dkSql}`);
    const tsSql = ts.compile(q.dax).sql;
    assert.doesNotMatch(tsSql, /ON\s+\(\(_c\d+\s*=\s*_c\d+\)\s+AND\s+\([^)]*DATALENGTH/i,
      `${q.id} [tsql] still joins 100K rows on redundant FD DATALENGTH string predicate:\n${tsSql}`);
  }
});

test('efficiency: 07 and 08 simplify range-EXISTS over unique first_date aggregates into direct 1:1 joins', () => {
  for (const prefix of ['07-', '08-']) {
    const q = queryById(prefix);
    const sql = compiler10M.compile(q.dax).sql;
    // Must not materialize a UNION ALL {NULL} or self-join V21 range-join map over (first_date × Years).
    assert.doesNotMatch(sql, /\bUNION\s+ALL\b/i,
      `${q.id} still materializes UNION ALL {NULL} domain for first_date × Years range join:\n${sql}`);
    assert.doesNotMatch(sql, /FROM\s+(v\d+)\)\s+AS\s+\w+\s+JOIN\s+\(SELECT[^()]+FROM\s+\1\)/i,
      `${q.id} still emits redundant self-join over year-start CTE:\n${sql}`);
  }
});

test('efficiency & correctness: 06 K1/K2 interval bucketing scans "sales" once on all 4 dialects and matches Power BI on multi-date and NULL OrderKey', async () => {
  const q06 = queryById('06-');
  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const c = createCompiler(model, { dialect, orphans: () => false });
    const { sql } = c.compile(q06.dax);
    assert.equal(countSalesScans(sql), 1, `06 [${dialect}] scans "sales" ${countSalesScans(sql)} times (target 1)`);
  }
  // Verify K2 multi-date OrderKey + NULL OrderKey + NULL DeliveryDate edge cases in an isolated DuckDB.
  const edgeDb = await DuckDBInstance.create(':memory:');
  const edgeCon = await edgeDb.connect();
  try {
    await edgeCon.run(`
      CREATE TABLE "date" AS
      SELECT d::DATE AS "Date", year(d)::BIGINT AS "Year", month(d)::BIGINT AS "MonthNumber"
      FROM generate_series(DATE '2020-01-01', DATE '2020-04-30', INTERVAL 1 DAY) t(d);
      CREATE TABLE "sales" (
        "OrderKey" BIGINT, "LineNumber" BIGINT, "OrderDate" DATE, "DeliveryDate" DATE,
        "CustomerKey" BIGINT, "StoreKey" BIGINT, "ProductKey" BIGINT,
        "Quantity" BIGINT, "UnitPrice" DOUBLE, "NetPrice" DOUBLE, "UnitCost" DOUBLE,
        "CurrencyCode" VARCHAR, "ExchangeRate" DOUBLE
      );
      INSERT INTO "sales" VALUES
        (1, 1, DATE '2020-01-15', DATE '2020-02-10', 1, 1, 1, 1, 10, 10, 5, 'USD', 1),
        (2, 1, DATE '2020-01-20', DATE '2020-02-05', 1, 1, 1, 1, 10, 10, 5, 'USD', 1),
        (2, 2, DATE '2020-01-20', DATE '2020-03-05', 1, 1, 1, 1, 10, 10, 5, 'USD', 1),
        (NULL, 1, DATE '2020-01-25', DATE '2020-02-02', 1, 1, 1, 1, 10, 10, 5, 'USD', 1),
        (3, 1, DATE '2020-03-10', NULL, 1, 1, 1, 1, 10, 10, 5, 'USD', 1);
    `);
    const got = (await edgeCon.runAndReadAll(compilerPlain.compile(q06.dax).sql)).getRowObjectsJS().map(plain);
    assert.deepEqual(got.map(Object.values), [[2020, 1, 3, 3], [2020, 2, null, 1], [2020, 3, 1, null]]);
  } finally {
    edgeCon.closeSync?.();
    edgeDb.closeSync?.();
  }
});

test('efficiency & correctness: 35 shares belowJoins across RANKX (1 scan), 37 & 38 emit single-pass ROWS BETWEEN frames with 0 DECIMAL(38,15), and Polars 21 uses native FORMAT', async () => {
  // 35: RANKX shares belowJoins -> 1 scan of "sales" across all dialects.
  const q35 = queryById('35-');
  assert.equal(countSalesScans(compilerPlain.compile(q35.dax).sql), 1, '35 should scan "sales" once');
  const { rows: got35 } = await runDax(compilerPlain, q35.dax);
  const want35 = await runSql(`
    WITH b AS (
      SELECT p."Brand", SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS m
      FROM "sales" s JOIN "product" p USING ("ProductKey") GROUP BY 1
    )
    SELECT "Brand", m AS "Margin", RANK() OVER (ORDER BY m DESC)::BIGINT AS "RankSkip",
      DENSE_RANK() OVER (ORDER BY m DESC)::BIGINT AS "RankDense"
    FROM b ORDER BY "RankDense", "Brand"
  `);
  assert.deepEqual(got35.map(Object.values), want35.map(Object.values));

  // 37 & 38: single-pass ROWS BETWEEN window frames (LAG on Polars to avoid rolling_sum on decimal), 0 CTEs, 0 DECIMAL(38,15).
  for (const [prefix, frameRe, polarsRe] of [
    ['37-', /ROWS BETWEEN 2 PRECEDING AND CURRENT ROW/, /LAG\([^)]+,\s*2\)\s+OVER/],
    ['38-', /ROWS BETWEEN 1 PRECEDING AND 1 PRECEDING/, /LAG\([^)]+,\s*1\)\s+OVER/],
  ]) {
    const q = queryById(prefix);
    for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
      const sql = createCompiler(model, { dialect, orphans: () => false }).compile(q.dax).sql;
      assert.match(sql, dialect === 'polars' ? polarsRe : frameRe, `${q.id} [${dialect}] unexpected window SQL:\n${sql}`);
      if (dialect === 'polars') assert.doesNotMatch(sql, /ROWS BETWEEN/, `${q.id} [polars] should avoid rolling_sum ROWS BETWEEN on decimal:\n${sql}`);
      assert.doesNotMatch(sql, /\bWITH\s+v\d+\s+AS\b/i, `${q.id} [${dialect}] should not need a self-joined CTE:\n${sql}`);
      assert.doesNotMatch(sql, /DECIMAL\s*\(\s*38\s*,\s*15\s*\)/i, `${q.id} [${dialect}] should not trigger exact DECIMAL(38,15):\n${sql}`);
    }
  }
  const { rows: got37 } = await runDax(compilerPlain, queryById('37-').dax);
  const want37 = await runSql(`
    WITH ym AS (SELECT d."YearMonthNumber", SUM(s."Quantity" * s."NetPrice") AS s FROM "sales" s JOIN "date" d ON d."Date" = s."OrderDate" GROUP BY 1)
    SELECT "YearMonthNumber", s, SUM(s) OVER (ORDER BY "YearMonthNumber" ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) FROM ym ORDER BY 1
  `);
  assert.deepEqual(got37.map(Object.values), want37.map(Object.values));

  const { rows: got38 } = await runDax(compilerPlain, queryById('38-').dax);
  const want38 = await runSql(`
    WITH cy AS (SELECT p."CategoryName", d."Year", SUM(s."Quantity" * s."NetPrice") AS s FROM "sales" s JOIN "product" p USING ("ProductKey") JOIN "date" d ON d."Date" = s."OrderDate" GROUP BY 1, 2)
    SELECT "CategoryName", "Year", s, SUM(s) OVER (PARTITION BY "CategoryName" ORDER BY "Year" ROWS BETWEEN 1 PRECEDING AND 1 PRECEDING) FROM cy ORDER BY 1, 2
  `);
  assert.deepEqual(got38.map(Object.values), want38.map(Object.values));

  // Polars 21 native FORMAT cuts 63 KB cascading projection bloat by ~3x.
  const pl21 = createCompiler(model, { dialect: 'polars', orphans: () => false }).compile(queryById('21-').dax).sql;
  assert.ok(pl21.length < 30000, `21 [polars] SQL too large (${pl21.length} bytes; expected < 30 KB with native FORMAT)`);

  // Guard: starSumProvider must never roll up USERELATIONSHIP (DeliveryDate) from active (OrderDate) sums.
  const urelDax = `EVALUATE SUMMARIZECOLUMNS('Date'[Year], 'Product'[CategoryName], "Ordered", [Sales Amount], "Delivered", [Sales Delivered], "CatTotal", CALCULATE([Sales Amount], REMOVEFILTERS('Date'))) ORDER BY 'Date'[Year], 'Product'[CategoryName]`;
  const { rows: gotUrel } = await runDax(compilerPlain, urelDax);
  const wantUrel = await runSql(`
    WITH o AS (SELECT d."Year", p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS ord FROM "sales" s JOIN "date" d ON d."Date" = s."OrderDate" JOIN "product" p USING ("ProductKey") GROUP BY 1, 2),
         del AS (SELECT d."Year", p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS dv FROM "sales" s JOIN "date" d ON d."Date" = s."DeliveryDate" JOIN "product" p USING ("ProductKey") GROUP BY 1, 2),
         ct AS (SELECT p."CategoryName", SUM(s."Quantity" * s."NetPrice") AS tot FROM "sales" s JOIN "product" p USING ("ProductKey") GROUP BY 1),
         k AS (SELECT DISTINCT d."Year", p."CategoryName" FROM "date" d CROSS JOIN "product" p)
    SELECT k."Year", k."CategoryName", o.ord, del.dv, ct.tot
    FROM k LEFT JOIN o USING ("Year", "CategoryName") LEFT JOIN del USING ("Year", "CategoryName") LEFT JOIN ct USING ("CategoryName")
    WHERE o.ord IS NOT NULL OR del.dv IS NOT NULL OR ct.tot IS NOT NULL
    ORDER BY 1, 2
  `);
  assert.deepEqual(gotUrel.map(Object.values), wantUrel.map(Object.values));
});

test('general-purpose opts: dim-leaf sortKey lift, TOPN FD attr deferral, FD join-key pruning, monotonic as-of DISTINCTCOUNT, and single-pass Pareto/RANKX windows', async () => {
  // 1. textSortKey lifts into the dimension leaf for aggregate(join) (computed once per product, not per fact row).
  const textCmpSql = createCompiler(model, { dialect: 'duckdb' }).compile(`
    EVALUATE SUMMARIZECOLUMNS('Date'[Year], "MPlus", SUMX('Sales', IF(RELATED('Product'[Brand]) > "M", 'Sales'[Quantity] * 'Sales'[NetPrice])))
  `).sql;
  assert.ok(textCmpSql.includes('icu_sort_key'), 'expected DuckDB ICU sort key for text comparison');
  assert.match(textCmpSql, /icu_sort_key[\s\S]*?AS x\d+\s+FROM \(SELECT[^)]+FROM "product"/, `expected icu_sort_key lifted into "product" leaf:\n${textCmpSql}`);

  // 2. 03 time-intel pre-aggregates sales by OrderDate below LEFT JOIN date.
  const q03Sql = createCompiler(model, { dialect: 'duckdb' }).compile(queryById('03-').dax).sql;
  assert.match(q03Sql, /FROM \(SELECT [^)]+"OrderDate"[^)]+FROM "sales"[^)]+\) AS s\d+ GROUP BY _c\d+\) AS l\d+ LEFT JOIN \(SELECT [^)]+FROM "date"/,
    `03 should pre-aggregate sales by OrderDate before joining date:\n${q03Sql}`);

  // 3. 24 defers CountryFull out of GROUP BY and hoists the 1-to-1 lookup above RANK() <= 20.
  const q24 = queryById('24-');
  const q24Sql = createCompiler(model, { dialect: 'duckdb' }).compile(q24.dax).sql;
  const rankIdx = q24Sql.indexOf('<= 20');
  const countryIdx = q24Sql.indexOf('."CountryFull"');
  assert.ok(rankIdx > 0 && countryIdx > rankIdx, `24 should join CountryFull AFTER RANK() <= 20:\n${q24Sql}`);
  const { rows: got24 } = await runDax(compilerPlain, q24.dax);
  const want24 = await runSql(`
    SELECT c."CustomerKey", c."CountryFull",
      SUM(s."Quantity" * s."NetPrice") AS "Sales",
      COUNT(DISTINCT s."OrderKey")::BIGINT AS "Orders",
      SUM(s."Quantity" * s."NetPrice") - SUM(s."Quantity" * s."UnitCost") AS "Margin"
    FROM "sales" s JOIN "customer" c USING ("CustomerKey")
    GROUP BY 1, 2 ORDER BY "Sales" DESC, 1 LIMIT 20
  `);
  assert.deepEqual(got24.map(Object.values), want24.map(Object.values));

  // 4. 20, 23, 47 strip FD dimension attributes from inner GROUP BY and outer JOIN ON (and stay hash-joinable on Polars).
  for (const prefix of ['20-', '23-', '47-']) {
    const q = queryById(prefix);
    const { rows: gotDefault } = await runDax(createCompiler(model, { dialect: 'duckdb' }), q.dax);
    const { rows: gotNoOrphans } = await runDax(compilerPlain, q.dax);
    assert.deepEqual(gotDefault.map(Object.values), gotNoOrphans.map(Object.values), `${q.id} default vs orphans=false mismatch`);
  }

  // 5. Monotonic as-of DISTINCTCOUNT collapses O(|fact| x |periods|) LATERAL mapping into MIN(Date) per customer -> GROUP BY first_d.
  const asofDax = `EVALUATE SUMMARIZECOLUMNS('Date'[Year], 'Date'[MonthNumber],
    "ToDate", CALCULATE([Active Customers], FILTER(ALL('Date'), 'Date'[Date] <= MAX('Date'[Date]))),
    "Month", [Active Customers]) ORDER BY 'Date'[Year], 'Date'[MonthNumber]`;
  const asofSql = createCompiler(model, { dialect: 'duckdb' }).compile(asofDax).sql;
  assert.doesNotMatch(asofSql, /\bLATERAL\b/i, `monotonic as-of DISTINCTCOUNT should eliminate LATERAL:\n${asofSql}`);
  assert.match(asofSql, /\bMIN\(/i, `monotonic as-of DISTINCTCOUNT should compute MIN(date) per key:\n${asofSql}`);
  const { rows: gotAsof } = await runDax(createCompiler(model, { dialect: 'duckdb' }), asofDax);
  const wantAsof = await runSql(`
    WITH periods AS (SELECT "Year", "MonthNumber", MAX("Date") AS max_d FROM "date" GROUP BY 1, 2),
         first_c AS (SELECT s."CustomerKey", MIN(d."Date") AS fd FROM "sales" s JOIN "date" d ON d."Date" = s."OrderDate" GROUP BY 1),
         todate AS (SELECT p."Year", p."MonthNumber", COUNT(DISTINCT f."CustomerKey")::BIGINT AS td FROM periods p JOIN first_c f ON f.fd <= p.max_d GROUP BY 1, 2),
         mon AS (SELECT d."Year", d."MonthNumber", COUNT(DISTINCT s."CustomerKey")::BIGINT AS m FROM "sales" s JOIN "date" d ON d."Date" = s."OrderDate" GROUP BY 1, 2)
    SELECT p."Year", p."MonthNumber", t.td, m.m
    FROM periods p LEFT JOIN todate t USING ("Year", "MonthNumber") LEFT JOIN mon m USING ("Year", "MonthNumber")
    WHERE t.td IS NOT NULL OR m.m IS NOT NULL ORDER BY 1, 2
  `);
  assert.deepEqual(gotAsof.map(Object.values), wantAsof.map(Object.values));
  for (const dialect of ['tsql', 'polars', 'sparksql']) assert.match(createCompiler(model, { dialect }).compile(asofDax).sql, /\bMIN\(/i, dialect);

  // 6. 09 & 10 Pareto cumulative & total collapse to single-pass OVER () + OVER (ORDER BY ...) with 0 CTEs on all 4 dialects.
  for (const prefix of ['09-', '10-']) {
    const q = queryById(prefix);
    for (const dialect of ['duckdb', 'polars', 'sparksql', 'tsql']) {
      const sql = createCompiler(model, { dialect }).compile(q.dax).sql;
      assert.doesNotMatch(sql, /\bWITH\s+v\d+\s+AS\b/i, `${q.id} [${dialect}] should need 0 CTEs:\n${sql}`);
      assert.match(sql, /SUM\([^)]+\)\s+OVER\s*\(\s*\)/i, `${q.id} [${dialect}] should use SUM() OVER () for grand total:\n${sql}`);
      assert.match(sql, /SUM\([^)]+\)\s+OVER\s*\(\s*ORDER BY\b/i, `${q.id} [${dialect}] should use SUM() OVER (ORDER BY) for cumulative:\n${sql}`);
    }
    const { rows: gotDefault } = await runDax(createCompiler(model, { dialect: 'duckdb' }), q.dax);
    const { rows: gotPlain } = await runDax(compilerPlain, q.dax);
    assert.deepEqual(gotDefault.map(Object.values), gotPlain.map(Object.values), `${q.id} default vs orphans=false mismatch`);
  }

  // 7. 35 fuses sibling RANK + DENSE_RANK windows into one LEFT JOIN and fuses sibling CROSS JOIN count aggregates.
  const q35Sql = createCompiler(model, { dialect: 'duckdb' }).compile(queryById('35-').dax).sql;
  const ctes = [...q35Sql.matchAll(/^(?:WITH )?(v\d+) AS (?:MATERIALIZED )?\(/gm)].map(m => m[1]);
  assert.equal(ctes.length, 5, `35 should drop its redundant CTEs (${ctes.join(', ')}):\n${q35Sql}`);
  // (The fourth: the brands with their measures, which the windows rank.)
  assert.equal((q35Sql.match(new RegExp(`\\bFROM ${ctes[3]}\\b`, 'g')) ?? []).length, 2, `35 should reference ${ctes[3]} twice (1 fused window join + 1 fused count agg):\n${q35Sql}`);
});

// With a host's row counts the fact is not grouped first, so 40's three brand conditions are asked of
// every fact row: each asks upper() first, and the lengths of the rows it keeps alone.
test('efficiency: 40-keepfilters-multi-brand-comparison reads a text\'s lengths only where its upper() matches', async () => {
  const { sql } = compiler10M.compile(queryById('40').dax);
  assert.equal(countSalesScans(sql), 1);
  assert.equal(sql.match(/GROUP BY/g).length, 1);
  assert.equal(sql.match(/CASE WHEN \(upper\([^=]*= '[A-Z]+' AND strlen\(/g)?.length, 3);
  assert.doesNotMatch(sql, /CASE WHEN \(?strlen\(/);

  // The lengths still decide: upper() makes an S of ſ and an I of ı, which are other letters to Power BI.
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  await con.run(`CREATE TABLE T(b VARCHAR); INSERT INTO T VALUES ('is'), ('IS'), ('iſ'), ('ıs'), ('x'), (NULL)`);
  const c = createCompiler({ tables: [{ name: 'T', columns: [{ name: 'b', type: 'string' }] }] });
  const n = cond => `COUNTROWS(FILTER(T, ${cond}))`;
  const q = `EVALUATE ROW("eq", ${n('T[b] = "is"')}, "ne", ${n('T[b] <> "is"')}, "in", ${n('T[b] IN {"Is", "X"}')})`;
  assert.deepEqual((await con.runAndReadAll(c.compile(q).sql)).getRows().map(r => r.map(Number)), [[2, 4, 3]]);
});

// The plan unnested (src/passes/unnest.js), which every engine is given: no apply and no correlated
// EXISTS left, and the same answers as the plan the optimizer decorrelates another way
// (src/passes/decorrelate.js).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { harness, sorted } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';
import { kids, scalarsOf, free } from '../src/passes/decorrelate.js';

let h;
before(async () => { h = await harness(bim, setup); });

// The applies and correlated EXISTS a plan holds.
function left(plan) {
  let n = 0;
  const seen = new Set();
  const R = r => { if (seen.has(r)) return; seen.add(r); if (r.k === 'apply') n++; kids(r).forEach(R); scalarsOf(r).forEach(S); };
  const S = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { if (free(x.rel).size) n++; R(x.rel); }
    (x.a ?? []).forEach(S); (x.w ?? []).flat().forEach(S); S(x.e);
  };
  R(plan.src);
  (plan.defs ?? []).forEach(d => R(d.rel));
  return n;
}

const QUERIES = [
  // A measure of each row: one grouping by the row's key, left-joined (no D).
  'EVALUATE ADDCOLUMNS(VALUES(Product[Color]), "s", [Sales Amount])',
  // A rank: the measure of each row of ALL beside each row (two levels).
  'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "r", RANKX(ALL(Product[Name]), [Sales Amount]))',
  // An iterator over the rows of a row, a measure of each (an apply in an apply's right).
  'EVALUATE ADDCOLUMNS(VALUES(Product[Color]), "m", MAXX(VALUES(Product[Name]), [Sales Amount]))',
  // A range: the dates up to the row's (D joined on the condition).
  'EVALUATE ADDCOLUMNS(VALUES(\'Date\'[Year]), "c", CALCULATE([Sales Amount], FILTER(ALL(\'Date\'[Year]), \'Date\'[Year] <= EARLIER(\'Date\'[Year]))))',
  // A filter by a measure: an EXISTS of the row's rows.
  'EVALUATE FILTER(VALUES(Product[Name]), CALCULATE(COUNTROWS(Sales)) > 0)',
  // A table of each row (GENERATE): a lateral join.
  'EVALUATE GENERATE(VALUES(Product[Color]), TOPN(1, VALUES(Product[Name]), [Sales Amount]))',
];

// The answer of the optimizer's plan.
const optimized = async q => sorted(await h.sql(h.dax.planSql(q, { optimize: true }).sql));

test('the unnested plan holds no apply and no correlated EXISTS, and answers as the optimized plan', async () => {
  for (const q of QUERIES) {
    assert.equal(left(h.dax.plan(q, { unnest: true })), 0, q);
    assert.deepEqual(sorted(await h.run(q)), await optimized(q), q);
  }
});

test("a filter of the outer rows is one of the values a measure is computed for, unless it is another each time", async () => {
  const sql = q => h.dax.compile(q).sql;
  const count = (s, re) => (s.match(re) ?? []).length;
  // The month ends alone, not every date, beside every date: the days of the month up to each.
  const ends = sql(`EVALUATE ADDCOLUMNS(FILTER(ALL('Date'[Date]), 'Date'[Date] = EOMONTH('Date'[Date], 0)),
    "n", VAR d = 'Date'[Date] RETURN COUNTROWS(DATESINPERIOD('Date'[Date], d, -1, MONTH)))`);
  assert.equal(count(ends, /WHERE \(COALESCE\((_c\d+), DATE '1899-12-30'\) = COALESCE\(last_day\(CAST\(\1 AS TIMESTAMP\)\), /g), 2, ends);
  const rows = (await h.sql(ends)).filter(r => r.Date != null);
  assert.equal(rows.length, 24);
  for (const r of rows) assert.equal(r.n, Number(r.Date.slice(8)), r.Date);
  // RAND is drawn once for each row, not again for its values.
  const alone = 'FILTER(VALUES(Product[Price]), RAND() >= 0)';
  const drawn = sql(`EVALUATE ADDCOLUMNS(${alone}, "n", COUNTROWS(FILTER(ALL(Product), Product[Price] <= EARLIER(Product[Price]))))`);
  assert.equal(count(drawn, /random\(\)/g), count(sql(`EVALUATE ${alone}`), /random\(\)/g), drawn);
});

test('a row matched by a date worked out of its own is joined to those dates, its values read once', async () => {
  // DATEADD's month ends, each kept where the day before it is one of the dates.
  const q = `EVALUATE CALCULATETABLE(VALUES('Date'[Date]), DATEADD('Date'[Date], -1, YEAR))`;
  const { sql } = h.dax.compile(q);
  assert.equal((sql.match(/WHERE \(COALESCE\((_c\d+), DATE '1899-12-30'\) = COALESCE\(last_day\(CAST\(\1 AS TIMESTAMP\)\), /g) ?? []).length, 1, sql);
  assert.doesNotMatch(sql, /GROUP BY/, sql);
  assert.deepEqual(sorted(await h.sql(sql)), await optimized(q), q);
});

test('a count of the rows a key matches is not tested where every row left has one', async () => {
  for (const q of [
    // The products of a rank, joined to the sales: a match is the join's.
    `EVALUATE SUMMARIZECOLUMNS(Product[Color], "best", CALCULATE([Sales Amount],
      FILTER(VALUES(Product[ProductKey]), RANKX(ALL(Product), [Sales Amount]) <= 3)))`,
    'EVALUATE FILTER(VALUES(Customer[City]), NOT ISEMPTY(CALCULATETABLE(Sales, Product[Color] = "Red")))',
  ]) {
    const { sql } = h.dax.compile(q);
    assert.doesNotMatch(sql, /COUNT\(\*\)|> 0\)/, sql);
    assert.deepEqual(sorted(await h.sql(sql)), await optimized(q), q);
  }
  // (Where none is a row too, it is.)
  const empty = 'EVALUATE FILTER(VALUES(Customer[City]), ISEMPTY(CALCULATETABLE(Sales, Product[Color] = "Red")))';
  const { sql } = h.dax.compile(empty);
  assert.match(sql, /COUNT\(\*\)/, sql);
  assert.deepEqual(sorted(await h.sql(sql)), await optimized(empty), empty);
});

test('a count over no rows is a blank in one step, not a 0 the projection above makes blank', async () => {
  const q = 'EVALUATE SUMMARIZECOLUMNS(Product[Color], "n", CALCULATE(COUNTROWS(Customer), Sales))';
  const { sql } = h.dax.compile(q);
  assert.doesNotMatch(sql, /COALESCE\(_c\d+, 0\) AS/, sql);
  assert.deepEqual(sorted(await h.sql(sql)), await optimized(q), q);
});

test('a key matched to itself and TRUE are no conditions: the groups and their measures one read of the fact', async () => {
  const q = `EVALUATE SUMMARIZE(Sales, Product[Color], Customer[City], "n", COUNTROWS(ALL(Product)), "m", MIN(Sales[Amount]))`;
  const { sql } = h.dax.compile(q);
  assert.doesNotMatch(sql, /\b(_c\d+) IS NOT DISTINCT FROM \1\b|WHERE TRUE/, sql);
  assert.equal(sql.match(/FROM "Sales"/g).length, 1, sql);
  assert.deepEqual(sorted(await h.sql(sql)), await optimized(q), q);
});

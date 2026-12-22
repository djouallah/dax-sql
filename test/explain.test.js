// The query plan: drawn as relational algebra, and its SQL giving the emitter's answers.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { harness, sorted } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';

let h;
before(async () => { h = await harness(bim, setup); });

const Q = 'EVALUATE SUMMARIZECOLUMNS(Category[Category], TREATAS({2024}, \'Date\'[Year]), "Sales", [Sales Amount])';

test('explain draws the query plan, the one the SQL is written from: the single fused grouping supplies the groups directly (blank rows dropped), TREATAS a list of its values', () => {
  const tree = h.dax.explain(Q);
  assert.equal(tree, h.dax.explain(Q, { unnest: true }));
  assert.equal(h.dax.planSql(Q).sql, h.dax.compile(Q).sql);
  assert.doesNotMatch(tree, /Apply|∃/);
  // The single fused grouping supplies the groups directly (no self-join), blank rows dropped.
  assert.match(tree, /^π {2}Category = g0, Sales = sum\n└─ σ {2}sum ≠ BLANK\n/);
  // The sales filtered by Date[Year] IN {2024} via semi-join, grouped by ProductKey first (filter-only OrderDate pruned), then by category.
  assert.match(tree, /γ {2}by g0 = Category\.Category; SUM\(sum\) → sum\n/);
  assert.match(tree, /γ {2}by Sales\.ProductKey; SUM\(Sales\.Amount\) → sum/);
  assert.match(tree, /Date\.Year IN \{2024\}/);
});

test('before the optimizer: the measure one grouping by the level\'s key; the year\'s dates a semi-join of the sales', () => {
  const tree = h.dax.explain(Q, { optimize: false });
  assert.doesNotMatch(tree, /×ᴬ Apply/);
  assert.match(tree, /└─ σ {2}sum ≠ BLANK\n/);
  assert.match(tree, /∃1 σ {2}Date\.Year IN \{2024\} ∧ \(Date\.Date = outer\.Sales\.OrderDate\)/);
});

test('the query plan\'s SQL answers as the compiled SQL does: unnested and optimized', async () => {
  for (const q of [Q,
    'EVALUATE ROW("s", [Sales Amount])',
    'EVALUATE ADDCOLUMNS(VALUES(Product[Name]), "r", RANKX(ALL(Product[Name]), [Sales Amount]))',
    'EVALUATE GROUPBY(Sales, Product[Color], "n", SUMX(CURRENTGROUP(), Sales[Qty]))',
    // Two measures over the same tables by two relationships: not one grouping.
    'EVALUATE SUMMARIZECOLUMNS(\'Date\'[Year], "o", [Sales Amount], "s", CALCULATE([Sales Amount], USERELATIONSHIP(Sales[ShipDate], \'Date\'[Date])))']) {
    const want = sorted(await h.run(q));
    for (const o of [{ unnest: true }, { optimize: true }]) assert.deepEqual(sorted(await h.sql(h.dax.planSql(q, o).sql)), want, `${q} (${JSON.stringify(o)})`);
  }
});

test('plan and planSql take a SELECT over the model too', async () => {
  const q = 'SELECT Color, AGG("Sales Amount") s FROM model GROUP BY ALL';
  assert.equal(h.dax.plan(q).k, 'output');
  assert.deepEqual(sorted(await h.sql(h.dax.planSql(q).sql)), sorted(await h.run(q)));
});

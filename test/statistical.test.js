import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';

let h;
before(async () => { h = await harness(bim, setup); });
after(() => h?.close());

test('distribution inverses round trip row-dependent probabilities in either tail', async () => {
  const rows = await h.run(`EVALUATE SELECTCOLUMNS({0.01, 0.3, 0.99}, "p", [Value],
    "n", NORM.S.DIST(NORM.S.INV([Value]), TRUE), "t", T.DIST(T.INV([Value], 3), 3, TRUE),
    "b", BETA.DIST(BETA.INV([Value], 2, 5, -1, 2), 2, 5, TRUE, -1, 2),
    "c", CHISQ.DIST.RT(CHISQ.INV.RT([Value], 6), 6)) ORDER BY [p]`);
  assert.deepEqual(rows.map(Object.values), [0.01, 0.3, 0.99].map(p => Array(5).fill(p)));
  await assert.rejects(h.run('EVALUATE { NORM.INV(1.1, 0, 1) }'), /function 'NORM.INV' has the wrong data type or the result is too large or too small/);
});

test('LINESTX reports one-predictor regression diagnostics and supports an origin constraint', async () => {
  const data = '{(1,3), (2,7), (3,7)}';
  const [[slope, r2, ss, df]] = (await h.run(`EVALUATE SELECTCOLUMNS(LINESTX(${data}, [Value2], [Value1]),
    "s", [Slope1], "r", [CoefficientOfDetermination], "ss", [RegressionSumOfSquares], "d", [DegreesOfFreedom])`)).map(Object.values);
  assert.deepEqual([slope, r2, ss, df], [2, 0.75, 8, 1]);
  const [[s]] = (await h.run(`EVALUATE SELECTCOLUMNS(LINESTX(${data}, [Value2], [Value1], FALSE()), "s", [Slope1])`)).map(Object.values);
  assert.ok(Math.abs(s - 38 / 14) < 1e-9);
  // Through the origin there is no Intercept column (Power BI: adv-fn-linest-no-constant).
  await assert.rejects(h.run(`EVALUATE SELECTCOLUMNS(LINESTX(${data}, [Value2], [Value1], FALSE()), "b", [Intercept])`), /Intercept/);
});

test('ranks skip ties, and nonblank value functions supply a filter even to a bare aggregate', async () => {
  const [values] = (await h.run(`EVALUATE ROW("absent", RANK.EQ(99, Sales[Qty]), "rank", RANK.EQ(2, Sales[Qty]),
    "g", GEOMEANX({1, BLANK(), 4}, [Value]), "first", FIRSTNONBLANKVALUE(VALUES(Product[Price]), SUM(Product[Price])),
    "last", LASTNONBLANKVALUE(Product[Price], SUM(Product[Price])))`)).map(Object.values);
  assert.deepEqual(values, [null, 4, 2, 20, 1000]);
});

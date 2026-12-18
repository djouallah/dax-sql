import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { harness, sorted } from './helpers.js';

const bim = { model: { tables: [{
  name: 'Products',
  columns: [{ name: 'Color', dataType: 'string' }, { name: 'Score', dataType: 'int64' }],
  measures: [{ name: 'Best', expression: 'MAX(Products[Score])' }, { name: 'Entries', expression: 'COUNTROWS(Products)' }],
}] } };
const h = await harness(bim, `CREATE TABLE Products AS SELECT * FROM
  (VALUES ('Red', 10), ('Blue', 9), ('Green', NULL), ('Black', -1)) v(Color, Score)`);
after(() => h.close());
const groups = 'SELECT Color FROM model GROUP BY Color';

test('HAVING evaluates an unselected aggregate per group', async () => {
  const expected = await h.sql('SELECT Color FROM Products GROUP BY Color HAVING MAX(Score) > 9');
  assert.deepEqual(await h.run(`${groups} HAVING AGG(Best) > 9`), expected);
  assert.deepEqual(await h.run(`${groups} HAVING MAX(Score) > 9`), expected);
});

test('ORDER BY an unselected aggregate ranks groups before LIMIT', async () => {
  const order = 'ORDER BY MAX(Score) DESC, Color ASC LIMIT 1';
  assert.deepEqual(await h.run(`${groups} ${order}`), await h.sql(`SELECT Color FROM Products GROUP BY Color ${order}`));
});

test('WHERE IN accepts a measure scoped to the inner ORDER BY', async () => {
  const inner = `${groups} ORDER BY AGG(Best) DESC LIMIT 1`;
  assert.deepEqual(await h.run(`SELECT Color FROM model WHERE Color IN (${inner}) GROUP BY Color`), [{ Color: 'Red' }]);
});

test('WITH TIES respects explicit NULLS FIRST even below negative scores', async () => {
  const ordered = `${groups} ORDER BY AGG(Best) ASC NULLS FIRST`;
  assert.deepEqual(await h.run(`${ordered} LIMIT 1`), [{ Color: 'Green' }]);
  assert.deepEqual(await h.run(`${ordered} FETCH FIRST 1 ROW WITH TIES`), [{ Color: 'Green' }]);
});

for (const limit of ['LIMIT 1', 'FETCH FIRST 1 ROW ONLY', 'FETCH FIRST 1 ROW WITH TIES']) {
  test(`nested ${limit} on tied groups`, async () => {
    const inner = `${groups} ORDER BY AGG(Entries) DESC ${limit}`;
    const rows = await h.run(`${groups} HAVING Color IN (${inner})`);
    // Any one of the tied colors is valid without WITH TIES.
    if (limit.endsWith('WITH TIES')) assert.deepEqual(sorted(rows), sorted(await h.sql('SELECT Color FROM Products')));
    else assert.equal(rows.length, 1);
  });
}

test('T-SQL LIMIT 0 does not emit a forbidden zero FETCH count', () => {
  const c = createCompiler(tmslToModel(bim), { dialect: 'tsql' });
  for (const tail of ['LIMIT 0', 'ORDER BY Color LIMIT 0 OFFSET 3']) {
    const { sql } = c.compile(`${groups} ${tail}`);
    assert.doesNotMatch(sql, /\bFETCH\s+(FIRST|NEXT)\s+0\s+ROWS?\b/i);
    assert.match(sql, /\bTOP\s*\(?0\b|\bWHERE\s+(?:\(?1\s*=\s*0|0\s*=\s*1)/i);
  }
});

test('Spark SQL OFFSET alone does not cap the result', () => {
  const c = createCompiler(tmslToModel(bim), { dialect: 'sparksql' });
  const { sql } = c.compile(`${groups} OFFSET 1`);
  assert.match(sql, /\bOFFSET 1\b/i);
  assert.doesNotMatch(sql, /\bLIMIT\s+\d+/i);
});

test('SQL pagination preserves exact signed 64-bit counts', () => {
  const n = '9007199254740993';
  const { sql } = h.dax.compile(`${groups} LIMIT ${n} OFFSET ${n}`);
  assert.ok(sql.endsWith(`LIMIT ${n} OFFSET ${n}`), sql);
});

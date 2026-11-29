import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';

const compiler = createCompiler({ tables: [] });
let con, db;
async function run(dax) {
  if (!con) {
    const { DuckDBInstance } = await import('@duckdb/node-api');
    db = await DuckDBInstance.create(':memory:');
    con = await db.connect();
  }
  return (await con.runAndReadAll(compiler.compile(`EVALUATE ${dax}`).sql)).getRows();
}
after(() => { con?.closeSync(); db?.closeSync(); });

test('loan, depreciation and dated cash-flow functions preserve their error boundaries', () => {
  for (const expr of ['PMT(1,2)', 'DB(10,1,3,2,12,99)', 'XIRR({1},[Value])'])
    assert.throws(() => compiler.compile(`EVALUATE ROW("v",${expr})`), { code: 'SEMANTIC' });
  for (const dialect of ['tsql', 'polars', 'datafusion']) {
    const c = createCompiler({ tables: [] }, { dialect });
    for (const expr of ['PMT(0,2,100)', 'COUPNUM(DATE(2020,1,1),DATE(2021,1,1),2)', 'XIRR({1},[Value],[Value])'])
      assert.throws(() => c.compile(`EVALUATE ROW("v",${expr})`), { code: 'UNSUPPORTED' });
  }
});

test('zero-rate payments and a zero or positive solved rate in row context', async () => {
  const rows = await run('ADDCOLUMNS({100,200},"p",PMT(0,2,[Value]),"r",RATE(1,0,-100,[Value])) ORDER BY [Value]');
  assert.deepEqual(rows.map(row => row[1]), [-50, -100]);
  assert.ok(Math.abs(rows[0][2]) < 1e-10 && Math.abs(rows[1][2] - 1) < 1e-10);
});

test('VDB can switch to straight-line depreciation or keep declining balance', async () => {
  assert.deepEqual(await run('ROW("s",VDB(1000,0,4,2,4),"n",VDB(1000,0,4,2,4,2,TRUE()))'), [[250, 187.5]]);
});

test('XIRR accepts losses, and uses the caller’s alternate only when no rate exists', async () => {
  const flows = `VAR T=DATATABLE("D",DATETIME,"A",DOUBLE,{{"2022-01-01",100},{"2023-01-01",75}}) RETURN `;
  assert.deepEqual(await run(`${flows}ROW("r",XIRR(T,IF([A]=100,-[A],[A]),[D]),"a",XIRR(T,[A],[D],0.1,-500))`), [[-0.25, -500]]);
  await assert.rejects(run(`${flows}ROW("e",XIRR(T,[A],[D]))`), /XIRR/);
});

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
});

test('zero-rate payments and a zero or positive solved rate in row context', async () => {
  const rows = await run('ADDCOLUMNS({100,200},"p",PMT(0,2,[Value]),"r",RATE(1,0,-100,[Value])) ORDER BY [Value]');
  assert.deepEqual(rows.map(row => row[1]), [-50, -100]);
  assert.ok(Math.abs(rows[0][2]) < 1e-10 && Math.abs(rows[1][2] - 1) < 1e-10);
});

// Each stage a CTE, its names read there: inlined, MDURATION's schedule was 648 KB of SQL.
test('Polars lifts a bond function, and one solved by iteration, into CTEs over every row', () => {
  const polars = createCompiler({ tables: [] }, { dialect: 'polars' });
  const sql = dax => polars.compile(`EVALUATE ${dax}`).sql;
  const md = sql('ADDCOLUMNS({4,5},"d",MDURATION(DATE(2020,1,15),DATE(2030,3,31),[Value]/100,0.05,2,1))');
  assert.ok(md.length < 12000, String(md.length));
  const rate = sql('ADDCOLUMNS({100,200},"r",RATE(1,0,-100,[Value]))');
  assert.match(rate, /WITH RECURSIVE/);
  assert.match(rate, /ON fin_r\.(_rid\w*) = fin_p\.\1/);
});

test('VDB can switch to straight-line depreciation or keep declining balance', async () => {
  assert.deepEqual(await run('ROW("s",VDB(1000,0,4,2,4),"n",VDB(1000,0,4,2,4,2,TRUE()))'), [[250, 187.5]]);
});

test('XIRR accepts losses, and uses the caller’s alternate only when no rate exists', async () => {
  const flows = `VAR T=DATATABLE("D",DATETIME,"A",DOUBLE,{{"2022-01-01",100},{"2023-01-01",75}}) RETURN `;
  // (Power BI's bisection stops within 1e-8 of the rate: adv-fn-xirr-probe-*.)
  const [[r, a]] = await run(`${flows}ROW("r",XIRR(T,IF([A]=100,-[A],[A]),[D]),"a",XIRR(T,[A],[D],0.1,-500))`);
  assert.ok(Math.abs(r + 0.25) < 1e-8, String(r));
  assert.equal(a, -500);
  await assert.rejects(run(`${flows}ROW("e",XIRR(T,[A],[D]))`), /XIRR/);
});

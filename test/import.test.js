import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './helpers.js';
import { createCompiler } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';

const tables = ['Dim', 'Fact'].map(name => ({ name, columns: [{ name: 'K', dataType: 'string' }] }));
const rel = { name: 'link', fromTable: 'Fact', fromColumn: 'K', toTable: 'Dim', toColumn: 'K' };
const setup = `CREATE TABLE Dim AS SELECT 'x ' AS K; CREATE TABLE Fact AS SELECT 'x' AS K`;
const q = 'EVALUATE ROW("n",COUNTROWS(VALUES(Dim[K])),"a",COUNTROWS(ALL(Dim)),"k",MAX(Dim[K]))';
const bim = { model: { tables, relationships: [rel] } };

test('Import TOPNSKIP pages stored rows, without extending a tie or counting the generated blank', async t => {
  const h = await harness(bim, `CREATE TABLE Dim AS SELECT * FROM (VALUES ('a'), ('b'), ('c'), ('d')) t(K);
    CREATE TABLE Fact AS SELECT * FROM (VALUES ('a'), ('b'), ('b'), ('x')) t(K)`, { semantics: 'import' });
  t.after(h.close);
  const page = 'EVALUATE TOPNSKIP(2,1,SELECTCOLUMNS(Dim,"v",Dim[K]),[v],ASC) ORDER BY [v]';
  assert.deepEqual(await h.run(page), [{ v: 'b' }, { v: 'c' }]);
  assert.deepEqual(await h.run('EVALUATE TOPNSKIP(1,1,Fact,Fact[K],ASC)'), [{ K: 'b' }]);
  assert.deepEqual(await h.run('EVALUATE TOPNSKIP(1,1.0,Fact,Fact[K])'), []);
  assert.deepEqual(await h.run('EVALUATE TOPNSKIP(1,-1,Fact,Fact[K])'), [{ K: 'x' }]);
  const keys = 'EVALUATE TOPNSKIP(1,1,VALUES(Dim[K]),Dim[K]) ORDER BY Dim[K]';
  assert.deepEqual(await h.run(keys), [{ K: null }, { K: 'c' }]);
  await h.con.run("DELETE FROM Fact WHERE K='x'");
  assert.deepEqual(await h.sql(h.dax.planSql(keys, { optimize: true }).sql), [{ K: 'c' }]);
  assert.throws(() => h.dax.compile('EVALUATE TOPNSKIP(1,1,VALUES(Fact[K]),Fact[K])'), /incompatible/);
  assert.throws(() => h.dax.compile('EVALUATE TOPNSKIP(1,1,ADDCOLUMNS(Dim,"s",COUNTROWS(Fact)),[s])'), /incompatible/);
  assert.throws(() => createCompiler(tmslToModel(bim)).compile(page), /incompatible/);
});

test('Import TOPNSKIP takes neither the count nor the skip from an outer row', async t => {
  const tables = ['Paging', 'Fact'].map(name => ({ name, columns: [{ name: 'K', dataType: 'int64' }] }));
  const h = await harness({ model: { tables } },
    'CREATE TABLE Paging AS SELECT i AS K FROM range(1,3) t(i); CREATE TABLE Fact AS SELECT i AS K FROM range(1,5) t(i)',
    { semantics: 'import' });
  t.after(h.close);
  const query = args => `EVALUATE ROW("n",SUMX(VALUES(Paging[K]),COUNTROWS(TOPNSKIP(${args},Fact,Fact[K],ASC))))`;
  assert.deepEqual(await h.run(query('1,1')), [{ n: 2 }]);
  assert.throws(() => h.dax.compile(query('1,Paging[K]')), /TOPNSKIP/);
  assert.throws(() => h.dax.compile(query('Paging[K],1')), /TOPNSKIP/);
});

test('Import classic time intelligence checks the whole date column for year 9999, even under a filter', async t => {
  const dates = { name: 'Events', columns: [{ name: 'D', dataType: 'dateTime' }] };
  const h = await harness({ model: { tables: [dates] } },
    `CREATE TABLE Events AS SELECT * FROM (VALUES (TIMESTAMP '1066-10-14'), ('2024-02-29'), ('9998-12-31')) t(D)`,
    { semantics: 'import' });
  t.after(h.close);
  const q = 'EVALUATE ROW("d",CALCULATE(FIRSTDATE(Events[D]),Events[D]=dt"2024-02-29"))';
  const sql = h.dax.compile(q).sql;
  assert.deepEqual(await h.sql(sql), [{ d: '2024-02-29' }]);
  const period = n => `DATESINPERIOD(Events[D],dt"2024-02-29",${n})`;
  assert.deepEqual(await h.run(`EVALUATE ROW("n",COUNTROWS(${period('-1,YEAR')}),
    "a",MINX(${period('-1,YEAR')},Events[D]),"b",MINX(${period('-12,MONTH')},Events[D]))`),
    [{ n: 1, a: '2024-02-29', b: '2024-02-29' }]);
  await h.con.run("INSERT INTO Events VALUES ('9999-01-01')");
  await assert.rejects(h.sql(sql), /invalid numeric representation/);
  await assert.rejects(h.run('EVALUATE ENDOFMONTH(Events[D])'), /invalid numeric representation/);
  await assert.rejects(h.run('EVALUATE DATESBETWEEN(Events[D],dt"2024-01-01",dt"2024-12-31")'), /invalid numeric representation/);
  assert.deepEqual(await h.run('EVALUATE ROW("lo",MIN(Events[D]),"hi",MAX(Events[D]))'), [{ lo: '1066-10-14', hi: '9999-01-01' }]);
});

for (const [semantics, link] of [[undefined, rel], ['directlake', rel], ['import', rel],
  ['import', { ...rel, isActive: false, relyOnReferentialIntegrity: true }]]) {
  test(`${semantics ?? 'default'}: blank row and stored text (active: ${link.isActive ?? true})`, async t => {
    const h = await harness({ model: { tables, relationships: [link] } }, setup, { semantics });
    t.after(h.close);
    const sql = h.dax.compile(q).sql;
    const clean = semantics === 'import' ? { n: 1, a: 1, k: 'x' } : { n: 2, a: 2, k: 'x ' };
    assert.deepEqual(await h.sql(sql), [clean]);
    await h.con.run("INSERT INTO Fact VALUES ('missing')");
    assert.deepEqual(await h.sql(sql), [{ ...clean, n: 2, a: 2 }]);
    await h.con.run("DELETE FROM Fact WHERE K='missing'");
    assert.deepEqual(await h.sql(sql), [clean]);
  });
}

test('Import follows generated blanks up a chain, including when physical keys match', async t => {
  const parent = { ...tables[0], name: 'Parent' };
  const up = { ...rel, name: 'up', fromTable: 'Dim', toTable: 'Parent' };
  const model = { tables: [...tables, parent], relationships: [rel, up] };
  const h = await harness({ model }, `${setup}; CREATE TABLE Parent AS SELECT 'x' AS K`, { semantics: 'import' });
  t.after(h.close);
  const dax = 'EVALUATE ROW("n",COUNTROWS(VALUES(Parent[K])))';
  const { sql } = h.dax.planSql(dax, { optimize: true });
  assert.deepEqual(await h.sql(sql), [{ n: 1 }]);
  await h.con.run("INSERT INTO Fact VALUES ('missing')");
  assert.deepEqual(await h.sql(sql), [{ n: 2 }]);
  const known = createCompiler(tmslToModel({ model }), { semantics: 'import', orphans: r => r.name === 'link' });
  assert.deepEqual(await h.sql(known.compile(dax).sql), [{ n: 2 }]);
});

test('Import checks all keys before applying security to the blank row', async t => {
  for (const name of ['Fact', 'Dim']) {
    const roles = [{ name: 'R', modelPermission: 'read', tablePermissions: [{ name, filterExpression: `${name}[K]="x"` }] }];
    const h = await harness({ model: { ...bim.model, roles } }, `${setup}; INSERT INTO Fact VALUES ('missing')`, { semantics: 'import', roles: 'R' });
    t.after(h.close);
    const n = name === 'Dim' ? 1 : 2;
    assert.deepEqual(await h.run(q), [{ n, a: n, k: 'x' }]);
    if (name === 'Dim') assert.deepEqual(await h.run('EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Dim[K],"Total"),"x",1) ORDER BY [Total] DESC'),
      [{ K: null, Total: true, x: 1 }, { K: 'x', Total: false, x: 1 }]);
  }
});

test('Import trims stored text, not expressions, and uses its own text limit', async t => {
  const h = await harness(bim, `${setup}; INSERT INTO Dim VALUES (repeat('z',33000))`, { semantics: 'import', trailingSpaces: () => false });
  t.after(h.close);
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(Dim,"stored",LEN(Dim[K]),"expr",LEN(Dim[K]&" ")) ORDER BY [stored]'),
    [{ stored: 1, expr: 2 }, { stored: 32766, expr: 32767 }]);
  for (const [expr, length] of [['Dim[K]', 32766], ['LEFT(Dim[K],32764)', 32764]]) {
    const rows = await h.run(`EVALUATE SELECTCOLUMNS(Dim,"v",${expr}) ORDER BY [v]`);
    assert.deepEqual(rows.map(r => r.v.length), [1, length]);
  }
  assert.deepEqual(await h.run('EVALUATE ROW("n",MAXX(TOPN(1,Dim,Dim[K],DESC),LEN(Dim[K])))'), [{ n: 32766 }]);
  assert.deepEqual(await h.run('EVALUATE SELECTCOLUMNS(Dim,"r",RANKX(ALL(Dim),Dim[K],,ASC)) ORDER BY [r]'), [{ r: 1 }, { r: 2 }]);
});

test('Import counts the same spellings together as DISTINCT', async t => {
  const h = await harness({ model: { tables } }, `${setup}; INSERT INTO Dim VALUES ('X'),(NULL)`, { semantics: 'import' });
  t.after(h.close);
  assert.equal((await h.run('EVALUATE DISTINCT(Dim[K])')).length, 2);
  assert.deepEqual(await h.run(`EVALUATE ROW("n",DISTINCTCOUNT(Dim[K]),"d",COUNTROWS(DISTINCT(Dim[K])),
    "nb",DISTINCTCOUNTNOBLANK(Dim[K]))`), [{ n: 2, d: 2, nb: 1 }]);
});

test('a rolled-up text key has no first spelling in either mode', async t => {
  for (const semantics of ['import', 'directlake']) {
    const h = await harness({ model: { tables } }, `${setup}; INSERT INTO Dim VALUES ('z')`, { semantics, trailingSpaces: () => true });
    t.after(h.close);
    const rows = await h.run('EVALUATE SUMMARIZECOLUMNS(ROLLUPADDISSUBTOTAL(Dim[K],"Total"),"last",MAX(Dim[K])) ORDER BY [Total] DESC');
    assert.deepEqual(rows[0], { K: null, Total: true, last: 'z' });
  }
});

test('Direct Lake stays the default; Import accepts integrity and missing-key facts', async t => {
  const m = tmslToModel(bim);
  for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
    const compile = semantics => createCompiler(m, { semantics, dialect }).compile(q);
    assert.equal(compile().sql, compile('directlake').sql);
    assert.deepEqual(compile('import').columns, compile().columns);
  }
  const h = await harness(bim, setup, { semantics: 'import', orphans: () => false });
  t.after(h.close);
  assert.deepEqual(await h.run(q), [{ n: 1, a: 1, k: 'x' }]);
  const trusted = createCompiler(m, { semantics: 'import', assumeIntegrity: true });
  assert.deepEqual(await h.sql(trusted.compile(q).sql), [{ n: 1, a: 1, k: 'x' }]);
});

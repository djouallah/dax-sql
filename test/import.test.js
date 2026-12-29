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

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { harness } from './helpers.js';

const tables = ['Dim', 'Fact'].map(name => ({ name, columns: [{ name: 'K', dataType: 'string' }] }));
const rel = { name: 'link', fromTable: 'Fact', fromColumn: 'K', toTable: 'Dim', toColumn: 'K' };
const setup = `CREATE TABLE Dim AS SELECT 'x ' AS K; CREATE TABLE Fact AS SELECT 'x' AS K`;
const q = 'EVALUATE ROW("n",COUNTROWS(VALUES(Dim[K])),"a",COUNTROWS(ALL(Dim)),"k",MAX(Dim[K]))';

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

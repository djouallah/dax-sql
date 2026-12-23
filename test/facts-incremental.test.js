// The incremental facts check (#40): given the last answers and what happened to each table, the
// answers that still hold and one statement for the rest; its answers are the full check's on the
// same data, for appended fact rows, appended dimension rows, a dimension rewritten with every row
// kept, one rewritten with rows lost, and nothing changed.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';
import { harness } from './helpers.js';
import { bim, setup } from './fixtures/contoso.js';

let h;
before(async () => {
  h = await harness(bim, setup);
  // Two versions of a fact and a dimension: v0 the last check's data, v1 now's.
  await h.sql(`
    CREATE TABLE f0 AS SELECT * FROM (VALUES (1, 10), (2, 20)) t(k, p);
    CREATE TABLE d0 AS SELECT * FROM (VALUES (10, 'a'), (20, 'b'), (30, 'c')) t(p, name);
  `);
});

const model = { name: 'm', tables: [
  { name: 'F', columns: [{ name: 'k', type: 'int', key: true }, { name: 'p', type: 'int' }] },
  { name: 'D', columns: [{ name: 'p', type: 'int', key: true }, { name: 'name', type: 'string' }] },
], relationships: [{ from: { table: 'F', column: 'p' }, to: { table: 'D', column: 'p' } }] };

const REL = 'rel0|F|p', COL = 'D|name';
const rel = sql => `(${sql})`;
// The answers of the full check where each table reads `src[table]`.
async function fullCheck(src) {
  const f = createCompiler(model, { tableSource: t => rel(src[t.name]) }).factsCheck();
  const facts = f.read((await h.sql(f.sql))[0]);
  delete facts.orphanSample;
  return facts;
}
// The incremental check from the answers on `was`, now `now`, with `changes` and the added rows.
async function incremental(was, now, changes, added = {}) {
  const previous = await fullCheck(was);
  const f = createCompiler(model, { tableSource: t => rel(now[t.name]) })
    .factsCheck({ previous, changes, rowsAdded: t => rel(added[t.name]) });
  const facts = f.sql ? f.read((await h.sql(f.sql))[0]) : f.read({});
  delete facts.orphanSample;
  return { f, facts };
}
const v0 = { F: 'SELECT * FROM f0', D: 'SELECT * FROM d0' };

test('incremental checks preserve the default relation for full scans alongside added rows', async () => {
  const previous = await fullCheck(v0);
  const c = createCompiler(model, { tableSource: (t, fallback) => {
    assert.equal(fallback, `"${t.name}"`);
    return rel(v0[t.name]);
  } });
  const f = c.factsCheck({ previous, changes: { F: 'appended', D: 'same' }, rowsAdded: () => '(SELECT 3 AS k, 99 AS p)' });
  assert.deepEqual(f.added, { [REL]: 'F' });
  assert.equal(f.read((await h.sql(f.sql))[0]).orphans[REL], true);
});

test('nothing changed: no SQL, every answer settled as it was', async () => {
  const { f, facts } = await incremental(v0, v0, { F: 'same', D: 'same' });
  assert.equal(f.sql, null);
  assert.deepEqual(f.settled, await fullCheck(v0));
  assert.deepEqual(facts, await fullCheck(v0));
});

test('fact rows appended, one with a key the dimension lacks: found on the added rows alone', async () => {
  const now = { F: 'SELECT * FROM f0 UNION ALL SELECT 3, 99', D: 'SELECT * FROM d0' };
  const { f, facts } = await incremental(v0, now, { F: 'appended', D: 'same' }, { F: 'SELECT 3 AS k, 99 AS p' });
  assert.deepEqual(f.added, { [REL]: 'F' });
  assert.equal(facts.orphans[REL], true);
  assert.deepEqual(facts, await fullCheck(now));
});

test('fact rows appended, every key known: none, read on the added rows', async () => {
  const now = { F: 'SELECT * FROM f0 UNION ALL SELECT 3, 30', D: 'SELECT * FROM d0' };
  const { facts } = await incremental(v0, now, { F: 'appended', D: 'same' }, { F: 'SELECT 3 AS k, 30 AS p' });
  assert.deepEqual(facts, await fullCheck(now));
});

test('dimension rows appended, one past 32,764 characters: its added rows checked; the orphans hold', async () => {
  const now = { F: 'SELECT * FROM f0', D: "SELECT * FROM d0 UNION ALL SELECT 40, repeat('d', 32765)" };
  const { f, facts } = await incremental(v0, now, { F: 'same', D: 'appended' }, { D: "SELECT 40 AS p, repeat('d', 32765) AS name" });
  assert.equal(f.settled.orphans[REL], false);
  assert.deepEqual(f.added, { [COL]: 'D' });
  assert.equal(facts.trailingSpaces[COL], true);
  assert.deepEqual(facts, await fullCheck(now));
});

test('orphans before, the dimension rewritten with every row kept and the missing key added: checked again', async () => {
  const was = { F: 'SELECT * FROM f0 UNION ALL SELECT 3, 99', D: 'SELECT * FROM d0' };
  const now = { F: was.F, D: "SELECT * FROM d0 UNION ALL SELECT 99, 'z'" };
  const { f, facts } = await incremental(was, now, { F: 'same', D: 'kept' });
  assert.ok(f.tables.orphans[REL]);
  assert.equal(facts.orphans[REL], false);
  assert.deepEqual(facts, await fullCheck(now));
});

test('a dimension rewritten with rows lost: checked again, and the fact rows lose their key', async () => {
  const now = { F: 'SELECT * FROM f0', D: "SELECT * FROM d0 WHERE p <> 20" };
  const { facts } = await incremental(v0, now, { F: 'same', D: 'other' });
  assert.equal(facts.orphans[REL], true);
  assert.deepEqual(facts, await fullCheck(now));
});

test('orphans before, the fact rewritten with rows lost: checked again (they may be gone)', async () => {
  const was = { F: 'SELECT * FROM f0 UNION ALL SELECT 3, 99', D: 'SELECT * FROM d0' };
  const { facts } = await incremental(was, v0, { F: 'other', D: 'same' });
  assert.equal(facts.orphans[REL], false);
  assert.deepEqual(facts, await fullCheck(v0));
});

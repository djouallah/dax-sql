// Every dialect, as text: every conformance query compiles to its SQL, or is refused with a
// DaxError (the dialect can't write it), never with an exception of the compiler's own; and its
// query plan draws, every way it can be made. Whether the answers are DAX's is the conformance
// suite's, on each engine (polars.yml, sparksql.yml, tsql.yml); T-SQL's shapes
// are tsql.test.js's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCompiler, DaxError, Dialect } from '../src/index.js';
import { tmslToModel } from '../formats/tmsl.js';
import { loadQueries, readBim } from '../conformance/tools/suite.mjs';

const queries = loadQueries({});

test('every hook the SQL writer asks a dialect for is declared in dialects/base.js', () => {
  const d = new Dialect(), src = readFileSync(new URL('../src/plan-sql.js', import.meta.url), 'utf8');
  const asked = new Set([...src.matchAll(/\bthis\.d\.(\w+)/g)].map(m => m[1]));
  assert.deepEqual([...asked].filter(k => !(k in d)), []);
});
const compilerFor = dialect => {
  const cs = new Map();
  return q => {
    const k = `${q.model}|${q.roles?.join(',') ?? ''}`;
    if (!cs.has(k)) cs.set(k, createCompiler(tmslToModel(readBim(q.model)), { dialect, columnNames: 'dax', ...(q.roles ? { roles: q.roles } : {}) }));
    return cs.get(k);
  };
};

for (const dialect of ['polars', 'sparksql']) {
  test(`${dialect}: every conformance query is its SQL, or refused with a DaxError`, () => {
    const of = compilerFor(dialect), raw = [];
    let compiled = 0;
    for (const q of queries) {
      try { of(q).compile(q.dax); compiled++; } catch (e) { if (!(e instanceof DaxError)) raw.push(`${q.model}/${q.family}/${q.id}: ${e.constructor.name}: ${e.message.split('\n')[0]}`); }
    }
    assert.deepEqual(raw, []);
    assert.ok(compiled > queries.length * 0.9, `${compiled} of ${queries.length} compiled`);
  });
}

test('a date moved by a constant number of months or days: that number alone, on every engine', () => {
  const moved = (n, unit) => ({ model: 'contoso', dax: `EVALUATE CALCULATETABLE(VALUES('Date'[Date]), DATEADD('Date'[Date], ${n}, ${unit}))` });
  for (const [dialect, year, days] of [
    ['duckdb', /to_months\(-12\)/, /to_days\(2\)/],
    ['tsql', /DATEADD\(MONTH, -12, /, /DATEADD\(DAY, 2, /],
    ['polars', /_c\d+ \+ INTERVAL '-12 months'/, /_c\d+ \+ INTERVAL '2 days'/],
    ['sparksql', /ADD_MONTHS\(CAST\(_c\d+ AS DATE\), -12\)/, /\+ 2L \* 86400000000L\)/],
  ]) {
    const of = compilerFor(dialect);
    for (const [q, text] of [[moved(-1, 'YEAR'), year], [moved(2, 'DAY'), days]]) assert.match(of(q).compile(q.dax).sql, text, `${dialect}: ${q.dax}`);
  }
});

test('sparksql: a distribution\'s log-gammas are written once each (LakeSail takes 0.3 s to plan one)', () => {
  const q = { model: 'contoso', dax: 'EVALUATE ROW("t", T.DIST(1.96, 10, TRUE), "tinv", T.INV(0.75, 2), "chi", CHISQ.DIST(0.5, 1, TRUE), "beta", BETA.DIST(2, 8, 10, TRUE, 1, 3))' };
  const { sql } = compilerFor('sparksql')(q).compile(q.dax);
  assert.equal(sql.match(/676\.5203681218851/g).length, 2 + 2 + 1 + 3, sql);
});

test('every conformance query\'s plan draws: as lowered, unnested and optimized', () => {
  const of = compilerFor('duckdb'), raw = [];
  for (const q of queries) {
    for (const o of [{ optimize: false }, { unnest: true }, { optimize: true }]) {
      try { assert.equal(typeof of(q).explain(q.dax, o), 'string'); } catch (e) { if (!(e instanceof DaxError)) raw.push(`${q.model}/${q.family}/${q.id} ${JSON.stringify(o)}: ${e.message.split('\n')[0]}`); }
    }
  }
  assert.deepEqual(raw, []);
});

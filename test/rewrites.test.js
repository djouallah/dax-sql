// Rewrites that must not change an answer, each on a plan or data where one did.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DuckDBInstance } from '@duckdb/node-api';
import { createCompiler } from '../src/index.js';
import * as P from '../src/plan.js';
import { conjuncts } from '../src/passes/decorrelate.js';
import { applyProbes } from '../src/passes/probes.js';
import { simplifyNullGuards } from '../src/passes/rollup/simplify-null-guards.js';
import { simplifyFunctionalRangeJoin } from '../src/passes/rollup/simplify-functional-range-join.js';

const int = v => ({ k: 'lit', v, t: 'int', nn: v !== null });

test('exact sums: a group of one ranks first, its sum added in one step or in two', async () => {
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  // Each day has one brand; the prices are those whose decimal sum moves when made a double between.
  await con.run(`CREATE TABLE P(k BIGINT, brand VARCHAR); INSERT INTO P VALUES (1, 'A'), (2, 'B');
    CREATE TABLE D(d BIGINT, m BIGINT); INSERT INTO D SELECT i, i % 7 FROM range(1, 2001) t(i);
    CREATE TABLE S AS SELECT i AS d, 1 + i % 2 AS k, (i * 7919 % 90000 + j * 0.01) * 1.1 AS v FROM range(1, 2001) t(i), range(1, 4) u(j)`);
  const model = { tables: [
    { name: 'P', columns: [{ name: 'k', type: 'int', key: true }, { name: 'brand', type: 'string' }] },
    { name: 'D', columns: [{ name: 'd', type: 'int', key: true }, { name: 'm', type: 'int' }] },
    { name: 'S', columns: [{ name: 'd', type: 'int' }, { name: 'k', type: 'int' }, { name: 'v', type: 'double' }],
      measures: [{ name: 'Sales', dax: 'SUM(S[v])' }, { name: 'Rank', dax: 'IF(NOT ISBLANK([Sales]), RANKX(ALLSELECTED(P[brand]), [Sales]))' }] },
  ], relationships: [
    { from: { table: 'S', column: 'k' }, to: { table: 'P', column: 'k' } },
    { from: { table: 'S', column: 'd' }, to: { table: 'D', column: 'd' } },
  ] };
  const c = createCompiler(model);
  const q = 'EVALUATE ADDCOLUMNS(CROSSJOIN(VALUES(D[m]), VALUES(D[d])), "r", [Rank])';
  for (const sql of [c.compile(q).sql, c.planSql(q, { optimize: true }).sql]) {
    const ranks = (await con.runAndReadAll(sql)).getRows().map(r => r[2]).filter(r => r !== null);
    assert.equal(ranks.length, 2000);
    assert.equal(ranks.filter(r => r !== 1n).length, 0);
  }
});

test('range join: a definition covers another use of it column for column only', () => {
  // L joined to the rows of T that a range matches: on T's own column (which L's is one of), or another.
  const plan = place => {
    const d = P.definition(P.values([[int(1), int(5), int(9)]], ['k', 'a', 'b'].map(n => P.newCol(n, 'int'))), 1);
    const L = P.shared(d), T = P.shared(d);
    const rows = P.values([[int(1), int(3)]], ['rk', 'rv'].map(n => P.newCol(n, 'int')));
    const R = P.aggregate(rows, [{ name: 'rk', expr: P.ref(rows.cols[0]) }], [{ name: 'v', fn: 'max', arg: P.ref(rows.cols[1]), extra: {}, t: 'int' }]);
    const M = P.distinct(P.project(P.join('inner', R, T, P.cmp('le', P.ref(R.cols[1]), P.ref(T.cols[2]))),
      [{ name: 'mk', expr: P.ref(R.cols[0]) }, { name: 'mb', expr: P.ref(T.cols[2]) }]));
    const on = P.and([P.eq(P.ref(L.cols[0]), P.ref(M.cols[0])), P.eq(P.ref(L.cols[place]), P.ref(M.cols[1]))]);
    return P.output(P.join('inner', L, M, on), [{ name: 'k', expr: P.ref(L.cols[0]), cast: null }], [], [d]);
  };
  const model = { relationships: [] };
  assert.equal(simplifyFunctionalRangeJoin(plan(2), model).src.k, 'project');   // rewritten
  assert.equal(simplifyFunctionalRangeJoin(plan(1), model).src.k, 'join');      // left as it is
});

test('null guards: NOT of a blank is not TRUE', () => {
  const rows = P.values([[int(1)]], [P.newCol('x', 'int')]);
  const guarded = v => simplifyNullGuards({ k: 'output', src: P.select(rows, P.not({ k: 'lit', v, t: 'bool', nn: v !== null })), defs: [] }).src.pred;
  assert.equal(guarded(null).op, 'not');
  assert.equal(guarded(false).op, 'true');
});

test('probes: an answer read whole or not used, and a blank kept unless there is none', () => {
  const plan = (t, op) => {
    const scan = (name, cols) => ({ k: 'scan', table: { name, columns: [] }, cols });
    const fk = P.newCol('fk', t), dk = P.newCol('dk', t), c = P.newCol('c', 'int');
    const match = P.exists(P.select(scan('D', [dk, c]), P.and([op(P.ref(dk), P.ref(fk)), P.eq(P.ref(c), int(1))])));
    return P.output(P.select(scan('F', [fk]), match), [{ name: 'fk', expr: P.ref(fk) }], [], []);
  };
  const compileProbe = () => 'S';
  const filters = (t, op, answer) => {
    const [{ key }] = applyProbes(plan(t, op), { compileProbe, probes: {} }).probes;
    return conjuncts(applyProbes(plan(t, op), { compileProbe, probes: { [key]: answer } }).plan.src.pred);
  };
  const literal = v => filters('datetime', P.eq, [v])[0].a?.[1].v;
  assert.equal(literal('2024-01-15 10:30'), '2024-01-15 10:30:00');
  assert.equal(literal('2024-01-15T10:30:00.5Z'), '2024-01-15 10:30:00.5');
  assert.equal(literal('2024-01-15 00:00'), '2024-01-15');
  for (const v of ['2024-01-15T10:00:00+02:00', '2024-01-15 10h']) assert.deepEqual(filters('datetime', P.eq, [v]).map(x => x.k), ['exists']);

  const shape = (op, answer) => filters('int', op, answer).map(x => x.op ?? x.k);
  assert.deepEqual(shape(P.key, { min: 1, max: 5 }), ['or', 'exists']);
  assert.deepEqual(shape(P.key, { min: 1, max: 5, hasNull: false }), ['ge', 'le', 'exists']);
  assert.deepEqual(shape(P.key, { min: null, max: null }), ['isnull', 'exists']);
  assert.deepEqual(shape(P.key, { min: null, max: null, count: 0 }), ['false']);
  assert.deepEqual(shape(P.eq, { min: null, max: null }), ['false']);
});

test('finer sums: a sum by two dimensions is read off one that keeps the key of the second', async () => {
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  await con.run(`CREATE TABLE P(k BIGINT, cat VARCHAR); INSERT INTO P SELECT i, 'c' || i % 3 FROM range(1, 10) t(i);
    CREATE TABLE D(d DATE, y BIGINT, q BIGINT); INSERT INTO D SELECT x, year(x), quarter(x) FROM (SELECT CAST(DATE '2022-01-01' + CAST(i AS INTEGER) AS DATE) AS x FROM range(0, 1096) t(i));
    CREATE TABLE S AS SELECT CAST(DATE '2022-01-01' + CAST(i * 37 % 1095 AS INTEGER) AS DATE) AS d, 1 + i % 9 AS k, i % 11 AS v FROM range(0, 5000) t(i) WHERE i % 9 <> 4 OR i % 2 = 0`);
  const model = { tables: [
    { name: 'P', columns: [{ name: 'k', type: 'int', key: true }, { name: 'cat', type: 'string' }] },
    { name: 'D', dateTable: true, columns: [{ name: 'd', type: 'datetime', key: true }, { name: 'y', type: 'int' }, { name: 'q', type: 'int' }] },
    { name: 'S', columns: [{ name: 'd', type: 'datetime' }, { name: 'k', type: 'int' }, { name: 'v', type: 'int' }],
      measures: [{ name: 'Sales', dax: 'SUM(S[v])' }] },
  ], relationships: [
    { from: { table: 'S', column: 'k' }, to: { table: 'P', column: 'k' } },
    { from: { table: 'S', column: 'd' }, to: { table: 'D', column: 'd' } },
  ] };
  const q = `EVALUATE SUMMARIZECOLUMNS(P[cat], D[y], D[q], "s", [Sales], "mat", CALCULATE([Sales], DATESINPERIOD(D[d], MAX(D[d]), -12, MONTH)), "py", CALCULATE([Sales], SAMEPERIODLASTYEAR(D[d]))) ORDER BY P[cat], D[y], D[q]`;
  // (With row counts that make grouping the fact by its keys first no gain, and without.)
  const { sql } = createCompiler(model, { orphans: () => false }).compile(q);
  const counted = createCompiler(model, { orphans: () => false, tableRows: t => ({ P: 2517, D: 4018, S: 1e7 })[t.name] }).compile(q).sql;
  for (const x of [sql, counted]) assert.equal(x.match(/FROM "S"/g).length, 1);
  assert.deepEqual((await con.runAndReadAll(counted)).getRows().map(String), (await con.runAndReadAll(sql)).getRows().map(String));
  // (The date table's blank row has a total of its own: DATESINPERIOD of a blank date.)
  const rows = (await con.runAndReadAll(sql)).getRows().filter(r => r[1] !== null);
  const want = (await con.runAndReadAll(`SELECT cat, y, q, SUM(v), (SELECT SUM(v) FROM S JOIN P p2 USING (k) WHERE p2.cat = g.cat AND S.d > last_day(g.last - INTERVAL 12 MONTH) AND S.d <= g.last),
      (SELECT SUM(v) FROM S JOIN P p2 USING (k) JOIN D d2 USING (d) WHERE p2.cat = g.cat AND d2.y = g.y - 1 AND d2.q = g.q)
    FROM (SELECT cat, y, q, MAX(d) AS last FROM P, D GROUP BY ALL) g JOIN (SELECT cat AS c, y AS yy, q AS qq, v FROM S JOIN P USING (k) JOIN D USING (d)) ON c = cat AND yy = y AND qq = q
    GROUP BY cat, y, q, last ORDER BY cat, y, q`)).getRows();
  assert.equal(rows.length, 36);
  assert.deepEqual(rows.map(r => r.map(String)), want.map(r => r.map(String)));
});

test('counts of the rows matched and of those not: one pass, each group as it was', async () => {
  const con = await (await DuckDBInstance.create(':memory:')).connect();
  await con.run(`CREATE TABLE C(k BIGINT, area VARCHAR); INSERT INTO C SELECT i, CASE WHEN i % 5 <> 0 THEN 'a' || i % 3 END FROM range(1, 41) t(i);
    CREATE TABLE D(d DATE, y BIGINT); INSERT INTO D SELECT x, year(x) FROM (SELECT CAST(DATE '2021-01-01' + CAST(i AS INTEGER) AS DATE) AS x FROM range(0, 1461) t(i));
    CREATE TABLE S AS SELECT CAST(DATE '2021-01-01' + CAST(i * 131 % 1461 AS INTEGER) AS DATE) AS d, 1 + i * 7 % 40 AS k FROM range(0, 90) t(i)`);
  const customers = op => `VAR cur = VALUES(S[k]) VAR prev = CALCULATETABLE(VALUES(S[k]), FILTER(ALL(D[d]), D[d] < MIN(D[d]))) RETURN COUNTROWS(${op}(cur, prev))`;
  const model = { tables: [
    { name: 'C', columns: [{ name: 'k', type: 'int', key: true }, { name: 'area', type: 'string' }] },
    { name: 'D', columns: [{ name: 'd', type: 'datetime', key: true }, { name: 'y', type: 'int' }] },
    { name: 'S', columns: [{ name: 'd', type: 'datetime' }, { name: 'k', type: 'int' }],
      measures: [{ name: 'New', dax: customers('EXCEPT') }, { name: 'Back', dax: customers('INTERSECT') }] },
  ], relationships: [
    { from: { table: 'S', column: 'k' }, to: { table: 'C', column: 'k' } },
    { from: { table: 'S', column: 'd' }, to: { table: 'D', column: 'd' } },
  ] };
  const q = 'EVALUATE SUMMARIZECOLUMNS(C[area], D[y], "new", [New], "back", [Back])';
  const want = (await con.runAndReadAll(`SELECT area, y, NULLIF(COUNT(*) FILTER (WHERE y = f), 0), NULLIF(COUNT(*) FILTER (WHERE y > f), 0)
    FROM (SELECT DISTINCT k, year(d) AS y, MIN(year(d)) OVER (PARTITION BY k) AS f FROM S) JOIN C USING (k) GROUP BY area, y`)).getRows();
  const text = rows => rows.map(r => r.map(String).join('|')).sort();
  assert.ok(want.some(r => r[2] === null) || want.some(r => r[3] === null));   // a group with none of one kind
  for (const options of [{}, { orphans: () => false }]) {
    const c = createCompiler(model, options), { sql } = c.compile(q);
    assert.deepEqual(text((await con.runAndReadAll(sql)).getRows()), text(want));
    assert.match(c.explain(q), /COUNT\(CASE WHEN ¬COALESCE.*COUNT\(CASE WHEN COALESCE|COUNT\(CASE WHEN COALESCE.*COUNT\(CASE WHEN ¬COALESCE/);
  }
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engine } from '../conformance/engines/dax-sql/db.mjs';
import { parseAnswer, stringifyAnswer } from '../conformance/tools/answers.mjs';
import { sameRows } from '../conformance/tools/rows.mjs';
import { changes, outcomes } from '../conformance/tools/tsql-summary.mjs';

test('Fabric reports distinguish regressions from existing misses and suite changes', () => {
  const queries = ['match', 'notMatch', 'notMatch', 'match'].map((outcome, i) => ({ id: String(i), outcome }));
  const before = outcomes({ queries, total: { match: 2, notMatch: 2 } });
  assert.equal(outcomes({ queries, total: { match: 3, notMatch: 2 } }), null);
  assert.deepEqual(changes(before, new Map([['2', 'notMatch'], ['0', 'notMatch'], ['1', 'match'], ['4', 'notMatch']])),
    { Regressions: ['0'], Recovered: ['1'], 'Still missing': ['2'], Added: ['4 (notMatch)'], Removed: ['3'] });
});

test('the DuckDB adapter keeps date arithmetic and preserves times past the first MiB of a CSV', async t => {
  const tmp = mkdtempSync(join(tmpdir(), 'dax-timestamp-'));
  t.after(() => rmSync(tmp, { recursive: true, maxRetries: 5 }));
  const bim = join(tmp, 'model.bim');
  writeFileSync(bim, JSON.stringify({ model: { tables: [{
    name: 'Events', columns: [{ name: 'Stamp', dataType: 'dateTime' }, { name: 'Day', dataType: 'dateTime' }],
    partitions: [{ source: { type: 'entity', entityName: 'Events' } }],
  }] } }));
  const csv = join(tmp, 'Events.csv');
  writeFileSync(csv, 'Stamp,Day\n' + '2025-01-01,2025-01-01\n'.repeat(48000) + '2025-01-02 13:45:00,2025-01-02\n');
  const e = await engine(fileURLToPath(new URL('..', import.meta.url)));
  const { con } = await e.database(bim, tmp);
  t.after(() => con.closeSync());
  assert.deepEqual((await con.runAndReadAll('SELECT CAST(MAX(Stamp) AS VARCHAR) FROM Events')).getRows(), [['2025-01-02 13:45:00']]);
  assert.deepEqual((await con.runAndReadAll('SELECT MAX(Day) - MIN(Day) FROM Events')).getRowsJS(), [[1n]]);
});

test('the DuckDB adapter and runner keep adjacent BIGINT keys distinct as JSON numbers', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'dax-bigint-'));
  t.after(() => rmSync(tmp, { recursive: true, maxRetries: 5 }));
  const root = fileURLToPath(new URL('..', import.meta.url));
  const runner = join(root, 'conformance', 'runner', 'run.mjs');
  const id = 'limits/limits/limits-detailrows-big';
  const answers = join(tmp, 'answers.json');
  const run = adapter => {
    const r = spawnSync(process.execPath, [runner, '--model', 'limits', '--grep', `${id}$`,
      '--adapter', `"${process.execPath}" ${adapter}`, '--answers', answers], {
      cwd: root, encoding: 'utf8', env: { ...process.env, TMP: tmp, TEMP: tmp, TMPDIR: tmp },
    });
    assert.ifError(r.error);
    return r;
  };
  const ok = run(`"${join(root, 'conformance', 'engines', 'dax-sql', 'adapter.mjs')}" .`);
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  assert.match(readFileSync(answers, 'utf8'), /"rows":\[\[9007199254740992\],\[9007199254740992\],\[9007199254740993\]\]/);
  const rounded = join(tmp, 'rounded.cjs');
  writeFileSync(rounded, `console.log(JSON.stringify({ id: '${id}', columns: ['K'], rows: Array(3).fill([9007199254740992]) }));`);
  const wrong = run(`"${rounded}"`);
  assert.equal(wrong.status, 1, wrong.stdout + wrong.stderr);
  assert.match(wrong.stdout, /Power BI 9007199254740993, engine 9007199254740992/);
});

test('large integer answers stay distinct from text and do not tighten double comparisons', () => {
  const a = 9007199254740992n, b = a + 1n;
  const rows = [[a, String(b), Number(a)], [b, String(b), Number(a)]];
  const got = parseAnswer(stringifyAnswer(rows));
  assert.deepEqual(got, rows);
  assert.ok(sameRows(got, [rows[1], rows[0]], false));
  assert.ok(!sameRows(got, [rows[0], rows[0]], false));
  assert.ok(!sameRows([[b]], [[String(b)]], true));
  assert.ok(sameRows([[Number(a)]], [[Number(a) + 2]], true));
  assert.ok(sameRows([[a, 'z'], [b, 'a']], [[Number(a), 'a'], [Number(a), 'z']], false));
});

test('the runner scores each answer match or not match', t => {
  const tmp = mkdtempSync(join(tmpdir(), 'strict-score-'));
  t.after(() => rmSync(tmp, { recursive: true, maxRetries: 5 }));
  const runner = fileURLToPath(new URL('../conformance/runner/run.mjs', import.meta.url));
  const id = 'contoso/errors/errors-unknown-measure';
  const adapter = join(tmp, 'answer.cjs'), report = join(tmp, 'report.json');
  for (const [answer, status, expected] of [
    [{ error: 'unknown measure' }, 0, 'match'],
    [{ error: 'SEMANTIC: DAX: unknown measure' }, 0, 'match'],
    [{ error: 'ERROR: A DateTime value is outside of the supported range.' }, 0, 'match'],
    // Not the engine's rejection: a query the compiler does not compile yet, a timeout.
    [{ error: 'ERROR: DAX: function X does not work yet' }, 1, 'notMatch'],
    [{ error: 'timeout after 30 s' }, 1, 'notMatch'],
    [{ rows: [[1]], columns: ['value'] }, 1, 'notMatch'],
  ]) {
    writeFileSync(adapter, `console.log(JSON.stringify(${JSON.stringify({ id, ...answer })}));`);
    const r = spawnSync(process.execPath, [runner, '--model', 'contoso', '--grep', `${id}$`,
      '--adapter', `"${process.execPath}" "${adapter}"`, '--report', report], {
      encoding: 'utf8', env: { ...process.env, TMP: tmp, TEMP: tmp, TMPDIR: tmp },
    });
    assert.ifError(r.error);
    assert.equal(r.status, status, r.stdout + r.stderr);
    assert.equal(JSON.parse(readFileSync(report)).queries[0].outcome, expected);
  }
});

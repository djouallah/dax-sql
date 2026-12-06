import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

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

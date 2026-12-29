// The rules a pull request is judged by (conformance/tools/pr): what is green, what is not, and what
// may be sent to Power BI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acceptedBy, classify, isolation, question, isQueryCode, resultOf } from '../conformance/tools/pr/rules.mjs';
import { verdict, comment, questions, JOBS } from '../conformance/tools/pr/verdict.mjs';
import { addedLines, reach, dark } from '../conformance/tools/pr/facts.mjs';

const pass = Object.fromEntries(Object.keys(JOBS).map(j => [j, 'success']));
const src = [{ filename: 'src/compiler.js', status: 'modified' }];
const facts = { contract: {}, tests: {}, random: { asked: 100, total: 0, changed: [] }, added: [], unreached: [], engines: {} };
const answer = v => ({ columns: ['[v]'], rows: [[v]] });
const judge = o => verdict({ files: src, jobs: pass, facts, ...o });
const kinds = v => v.reasons.map(r => r.kind);
// A pull request with one new query: Power BI's answer, main's and its own.
const added = (powerbi, main, pr, more = {}) => ({
  added: [{ key: 'edges/x/q', model: 'edges', dax: 'EVALUATE {1}' }],
  facts: { ...facts, tests: { behavior: ['t'] }, added: [{ key: 'edges/x/q', ...Object.fromEntries(['directlake', 'import'].map(m => [m, { main: answer(main), pr: { plain: answer(pr), optimized: answer(pr), ...more } }])) }] },
  powerbi: powerbi === undefined ? null : { 'added|directlake|edges/x/q': answer(powerbi), 'added|import|edges/x/q': answer(powerbi) },
});

test('a change that alters no answer is green once every check has passed', () => {
  assert.equal(judge({}).state, 'success');
  assert.equal(verdict({ files: [{ filename: 'README.md', status: 'modified' }] }).state, 'success');
});

test('nothing missing is ever green', () => {
  assert.equal(judge({ jobs: null }).state, 'pending');
  assert.equal(judge({ facts: null }).state, 'pending');
  for (const j of Object.keys(JOBS)) for (const r of [undefined, 'cancelled', 'skipped']) assert.equal(judge({ jobs: { ...pass, [j]: r } }).state, 'pending', `${j} ${r}`);
  for (const accepted of [false, true]) assert.equal(judge({ ...added(undefined, 1, 2), accepted }).state, 'pending');
  const silent = added(2, 1, 2);
  silent.powerbi['added|import|edges/x/q'] = { unanswered: 'the capacity is paused' };
  assert.equal(judge(silent).state, 'pending');
  assert.equal(judge({ stale: true }).state, 'pending');
});

test('a failed check is broken, which the label does not accept, unless main fails it too', () => {
  for (const [j, why] of Object.entries(JOBS)) if (why) assert.equal(judge({ jobs: { ...pass, [j]: 'failure' }, accepted: true }).state, 'failure', j);
  const upstream = { ...pass, 'ossie / ossie': 'failure', 'ossie-main / ossie': 'failure' };
  assert.equal(judge({ jobs: upstream }).state, 'success');
  assert.equal(judge({ jobs: { ...upstream, 'ossie-main / ossie': 'success' } }).state, 'failure');
});

test('a new answer is proven by Power BI alone', () => {
  const claimed = judge({ facts: { ...facts, tests: { behavior: ['calendar days'] } } });
  assert.deepEqual([claimed.state, kinds(claimed)], ['failure', ['unproven']]);
  const right = judge(added(2, 1, 2));
  assert.deepEqual([right.state, right.proofs.length], ['success', 2]);
  // Its query is one main answers already: no proof of the change.
  assert.deepEqual(kinds(judge(added(2, 2, 2))), ['unproven']);
  assert.deepEqual([judge({ ...added(1, 1, 2), accepted: true }).state, kinds(judge(added(1, 1, 2)))[0]], ['failure', 'broken']);
  // Right as compiled, wrong through the optimized plan.
  assert.equal(judge(added(2, 1, 2, { optimized: answer(3) })).state, 'failure');
});

test('a random query that changes is asked, and Power BI says who is right', () => {
  const changed = (powerbi, main, pr) => judge({
    facts: { ...facts, random: { asked: 100, total: 1, changed: [{ model: 'edges', semantics: 'directlake', dax: 'EVALUATE {1}', main: answer(main), pr: answer(pr) }] } },
    powerbi: powerbi && { 'random|0': powerbi },
  });
  assert.equal(changed(null, 1, 2).state, 'pending');
  assert.equal(changed(answer(2), 1, 2).state, 'success');
  assert.deepEqual(kinds(changed(answer(1), 1, 2)), ['broken', 'unproven']);
  assert.deepEqual(kinds(changed(answer(3), 1, 2)), ['unproven']);
  assert.deepEqual(kinds(changed({ error: 'no' }, 1, 2)), ['unproven']);
});

test('what no check can judge is the owner\'s to accept', () => {
  for (const filename of ['.github/workflows/pr.yml', 'conformance/golden/edges/text.json', 'conformance/runner/run.mjs', 'package-lock.json', 'docs/site.js', 'conformance/models/edges/model.bim']) {
    const files = [...src, { filename, status: 'modified' }];
    assert.deepEqual([judge({ files }).state, judge({ files, accepted: true }).state], ['failure', 'success'], filename);
  }
  const query = status => classify([{ filename: 'conformance/queries/edges/text/a.dax', status }]);
  assert.deepEqual([query('added').queries.length, query('modified').owner.length, query('removed').owner.length], [1, 1, 1]);
  assert.equal(classify([{ filename: 'NOTES.md', previous_filename: 'conformance/golden/edges/text.json', status: 'renamed' }]).owner.length, 1);
  for (const f of [{ tests: { promises: ['old test'] } }, { contract: { added: ['.x = 1'] } }, { unreached: [{ file: 'src/ir.js', line: 1, text: 'x()' }] }]) {
    assert.deepEqual([judge({ facts: { ...facts, ...f } }).state, judge({ facts: { ...facts, ...f }, accepted: true }).state], ['failure', 'success']);
  }
  assert.equal(judge({ facts: { ...facts, contract: { removed: ['.x = 1'] } }, accepted: true }).state, 'failure');
  assert.equal(judge({ isolation: ['src/ir.js: process'] }).state, 'failure');
});

test('the compiler reaching outside itself is seen, its comments and names are not', () => {
  const was = { 'src/check.js': 'const ON = process.env.X;' };
  assert.deepEqual(isolation({ 'src/check.js': 'const ON = process.env.X; // the process', 'src/a.js': "// eval, fetch(x)\nimport { b } from './b.js';\nfetchRows(1);" }, was), []);
  for (const s of ["import fs from 'node:fs';", "import {\n  a,\n} from 'https://x/y.js';", "export * from 'pkg';", 'globalThis.x', "await import('./x.js')", "f.constructor('return 1')()", "f['constructor']", 'fetch(u)', 'process.env.TOKEN', 'new Function("x")', '(0, eval)(s)']) {
    assert.equal(isolation({ 'src/a.js': s }).length, 1, s);
  }
  assert.equal(isolation({ 'src/check.js': 'const ON = process.env.X;\nprocess.exit()' }, was).length, 1);
});

test('a check that could not be set up is no result: not broken, and not green', () => {
  const job = name => ({ conclusion: 'failure', steps: [{ name: 'Set up job', conclusion: 'success' }, { name, conclusion: 'failure' }, { name: 'Upload', conclusion: 'skipped' }] });
  for (const s of ['Lean (elan, the toolchain formal/lean-toolchain pins)', 'Run actions/checkout@v4', 'Run npm ci --no-audit --no-fund']) assert.equal(resultOf(job(s)), 'setup failed', s);
  for (const s of ['Every pass keeps the plan\'s meaning', 'Run npx c8 --all npm test', 'Run node conformance/runner/run.mjs']) assert.equal(resultOf(job(s)), 'failure', s);
  assert.deepEqual([resultOf({ conclusion: 'success', steps: [] }), resultOf({ conclusion: null, status: 'queued' }), resultOf({ conclusion: 'failure' })], ['success', 'queued', 'failure']);
  assert.equal(judge({ jobs: { ...pass, 'formal / formal': 'setup failed' }, accepted: true }).state, 'pending');
});

test("the label counts when the owner put it on, for the checks it is about", () => {
  const run = { created_at: '2026-12-29T10:00:00Z' }, put = (login, created_at) => ({ actor: { login }, created_at });
  assert.equal(acceptedBy(put('djouallah', '2026-12-29T10:05:00Z'), run), true);
  assert.equal(acceptedBy(put('djouallah', '2026-12-29T09:59:00Z'), run), false);
  assert.equal(acceptedBy(put('someone', '2026-12-29T10:05:00Z'), run), false);
  assert.equal(acceptedBy(undefined, run), false);
});

test('only a DAX query that reads the model is sent to Power BI', () => {
  for (const q of ['EVALUATE {1}', '// note: x\n/* y */ define measure T[m] = 1 evaluate ROW("USERNAME", [INFO.TABLES])', "EVALUATE 'INFO'"]) assert.equal(question(q), null, q);
  for (const q of ['', '{ "delete": { "object": { "database": "x" } } }', '<Batch xmlns="x"/>', '// EVALUATE\n{ "refresh": {} }', 'SELECT * FROM $SYSTEM.DISCOVER_SESSIONS', 'DEFINE MEASURE T[m] = 1',
    'EVALUATE INFO.PARTITIONS()', 'EVALUATE info.view.tables()', 'EVALUATE { userprincipalname() }', 'EVALUATE {@p}', 'EVALUATE { "x }']) assert.notEqual(question(q), null, q);
});

test('Power BI is asked for new queries on both kinds of model, never for a refused one', () => {
  const q = { key: 'edges/x/q', model: 'edges', dax: 'EVALUATE {1}' };
  assert.deepEqual(questions({ facts, added: [q, { ...q, key: 'edges/x/r', refused: 'no' }] }).map(x => x.key), ['added|directlake|edges/x/q', 'added|import|edges/x/q']);
  assert.deepEqual(kinds(judge({ added: [{ ...q, refused: 'no' }] })), ['unproven']);
});

test('the comment says the state, the reasons and what the owner can do', () => {
  const v = judge({ facts: { ...facts, tests: { behavior: ['calendar days'] } } });
  const text = comment(v, { state: { head: 'abc' } });
  assert.match(text, /^<!-- pr-verdict \{"head":"abc"\} -->\n### 🔴 Not proven safe/);
  assert.match(text, /calendar days/);
  assert.match(text, /label `accepted`/);
  assert.doesNotMatch(comment(judge({ jobs: { ...pass, 'test / test': 'failure' } })), /label `accepted`/);
});

test('a new line that did not run is found, inside a line too; comments and closing braces are not', () => {
  assert.deepEqual(addedLines('+++ b/src/a.js\n@@ -1,0 +2,2 @@\n+x\n+y\n@@ -9 +12 @@\n-z\n+w\n+++ /dev/null\n@@ -1 +0,0 @@\n'), { 'src/a.js': [2, 3, 12] });
  const text = ['if (a) b();', '// never(a)', 'else if (c) d(); // e', '/* f', 'g */ h();', '}', 'i();', 'j();'].join('\n');
  const ran = (...missed) => { const at = missed.map(s => ({ count: 0, startOffset: text.indexOf(s), endOffset: text.indexOf(s) + s.length })); return reach(new Uint8Array(text.length), [{ ranges: [{ startOffset: 0, endOffset: text.length, count: 1 }, ...at] }], text.length); };
  const lines = [1, 2, 3, 4, 5, 6, 7, 8];
  assert.deepEqual(dark(text, lines, ran()), []);
  assert.deepEqual(dark(text, lines, ran('never', '// e', 'g', '}', 'd();')).map(d => d.line), [3]);
  assert.deepEqual(dark(text, lines, ran('i();\nj();')), [{ line: 7, lines: 2, text: 'i();' }]);
  assert.deepEqual(dark(text, [1], ran('i();')), []);
  // A file that nothing loaded; and one run that reached what another did not.
  assert.deepEqual(dark(text, lines, undefined).map(d => d.line), [1, 3, 5, 7]);
  assert.deepEqual(dark(text, lines, reach(ran('d();'), [{ ranges: [{ startOffset: 0, endOffset: text.length, count: 1 }] }], text.length)), []);
});

test('code the suite cannot reach is told apart', () => {
  assert.deepEqual(['src/passes/standard.js', 'src/dialects/duckdb.js', 'src/dialects/polars.js', 'formats/ossie.js', 'src/views.js'].map(isQueryCode), [true, true, false, false, false]);
});

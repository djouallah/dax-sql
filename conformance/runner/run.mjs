// Runs the suite against an engine through its adapter, and holds each answer against Power
// BI's (golden/). The engine is a black box: the runner knows only the adapter protocol
// (CONTRACT.md).
//
//   node runner/run.mjs --adapter "<command>" [--model m] [--family f] [--grep regex] [--report report.json]
//
// Each query matches Power BI's answer or does not: other rows, an error where Power BI answered,
// unsupported, no golden yet (or a stale one), Power BI rejecting a query that does not say
// `expect: error`. There is no list of queries excused. The exit code is 1 when one does not match.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadQueries, loadGoldens, modelDir } from '../tools/suite.mjs';
import { sameRows, ordered } from '../tools/rows.mjs';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const adapter = opt('adapter');
if (!adapter) {
  console.error('usage: node runner/run.mjs --adapter "<command>" [--model m] [--family f] [--grep regex] [--report report.json]');
  process.exit(2);
}
const grep = opt('grep') && new RegExp(opt('grep'));

const queries = loadQueries({ model: opt('model') })
  .filter(q => !opt('family') || q.family === opt('family'))
  .map(q => ({ ...q, key: `${q.model}/${q.family}/${q.id}` }))
  .filter(q => !grep || grep.test(q.key));
const goldens = new Map();
const golden = q => {
  const k = `${q.model}/${q.family}`;
  if (!goldens.has(k)) goldens.set(k, loadGoldens(q.model, q.family));
  return goldens.get(k)[q.id];
};

// --- the adapter ---

const dir = mkdtempSync(join(tmpdir(), 'dax-conformance-'));
const requestFile = join(dir, 'request.json');
writeFileSync(requestFile, JSON.stringify({
  version: 1,
  queries: queries.map(q => ({
    id: q.key, model: resolve(modelDir(q.model), 'model.bim'), data: resolve(modelDir(q.model), 'data'), dax: q.dax, roles: q.roles,
  })),
}));
const { map: answers, code: adapterCode } = await new Promise((done, fail) => {
  const child = spawn(`${adapter} "${requestFile}"`, { shell: true, stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  // Progress, on stderr every 15 s: the queries answered so far, those with an error, the time.
  const t0 = Date.now();
  let answered = 0, errors = 0, pending = '';
  child.stdout.on('data', d => {
    out += d;
    const lines = (pending + d).split('\n');
    pending = lines.pop();
    for (const l of lines) if (l.trim()) { answered++; if (l.includes('"error"')) errors++; }
  });
  const say = () => console.error(`… ${answered}/${queries.length} answered (${errors} with an error), ${Math.round((Date.now() - t0) / 1000)} s`);
  const tick = setInterval(say, 15000);
  child.on('error', fail);
  child.on('close', code => {
    clearInterval(tick);
    if (Date.now() - t0 > 15000) say();
    const map = new Map();
    for (const line of out.split('\n')) {
      if (!line.trim()) continue;
      let a;
      try { a = JSON.parse(line); } catch { continue; }
      if (a?.id) map.set(a.id, a);
    }
    if (code !== 0) console.error(`adapter exited with ${code}`);
    done({ map, code });
  });
});

// --- comparing ---

// (tools/rows.mjs: as a multiset unless the query has an ORDER BY, numbers within 1e-9.)

function outcome(q) {
  const g = golden(q), a = answers.get(q.key) ?? { error: 'no answer from the adapter', missing: true };
  if (!g || g.hash !== q.hash) return { kind: 'pending', detail: a.error ? `engine: ${a.error}` : `engine: ${a.rows?.length} rows` };
  // No answer is the adapter failing, never a rejection that matches Power BI's.
  if (a.missing && !a.unsupported) return { kind: 'error', detail: a.error };
  if (g.error && q.expect === 'error') {
    // A query that tests a rule of DAX: the engine has to reject it, as Power BI does.
    if (a.unsupported) return { kind: 'unsupported', detail: a.error };
    return a.error ? { kind: 'match' } : { kind: 'fail', detail: `rows where Power BI raises: ${g.error}` };
  }
  if (g.error) return a.error && !a.unsupported ? { kind: 'match' } : { kind: 'invalid', detail: g.error };
  if (a.unsupported) return { kind: 'unsupported', detail: a.error };
  if (a.error) return { kind: 'error', detail: a.error };
  if ((!Array.isArray(a.rows) || !Array.isArray(a.columns) || a.columns.length !== g.columns.length
    || !a.rows.every(row => Array.isArray(row) && row.length === g.columns.length))) {
    return { kind: 'fail', detail: 'adapter result does not have the expected table shape' };
  }
  if (sameRows(a.rows ?? [], g.rows, ordered(q.dax))) return { kind: 'match' };
  return { kind: 'fail', detail: `got ${JSON.stringify(a.rows).slice(0, 400)}\n    want ${JSON.stringify(g.rows).slice(0, 400)}` };
}

const report = queries.map(q => {
  const o = outcome(q);
  return { id: q.key, outcome: o.kind === 'match' ? 'match' : 'notMatch', why: o.kind, detail: o.detail ?? null };
});
const notMatch = report.filter(q => q.outcome === 'notMatch');
for (const q of notMatch) console.log(`NOT MATCH ${q.id} (${q.why}): ${q.detail}`);
const total = { match: report.length - notMatch.length, notMatch: notMatch.length };
console.log(`match ${total.match}, not match ${total.notMatch}`);
if (opt('report')) writeFileSync(opt('report'), JSON.stringify({ total, queries: report }, null, 1));
process.exit(adapterCode !== 0 || !report.length || total.notMatch ? 1 : 0);

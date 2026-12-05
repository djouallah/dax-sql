// Runs the suite against an engine through its adapter, and holds each answer against Power
// BI's (golden/). The engine is a black box: the runner knows only the adapter protocol
// (CONTRACT.md).
//
//   node runner/run.mjs --adapter "<command>" [--model m] [--family f] [--grep regex] [--ids file] [--report report.json] [--answers answers.json]
//     [--data <dir> --goldens <dir>]
//
// --data and --goldens: the model's tables another folder's (<dir>/model.bim, <dir>/data/*.csv: TPC-DS
// at a scale factor, tools/tpcds/scale.mjs --model-dir), held to Power BI's answers over them
// (<dir>/<model>/<family>.json, oracle-scale.yml). With --model.
//
// --answers writes the engine's answers as they came (by id: rows, results or error), for
// tools/determinism.mjs to hold two runs' to be the same.
//
// Each query works or it does not: it works when the engine gives Power BI's answer (its rows, or an
// error where Power BI raises one). Anything else does not: other rows, an error where Power BI
// answered, no Power BI answer yet (or a stale one), Power BI rejecting a query that does not say
// `expect: error`. Nothing is excused. The exit code is 1 when a query does not work.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { loadQueries, loadGoldens, modelDir } from '../tools/suite.mjs';
import { sameRows, ordered, digestRows } from '../tools/rows.mjs';

const args = process.argv.slice(2);
const opt = name => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const adapter = opt('adapter');
if (!adapter) {
  console.error('usage: node runner/run.mjs --adapter "<command>" [--model m] [--family f] [--grep regex] [--ids file] [--report report.json]');
  process.exit(2);
}
const grep = opt('grep') && new RegExp(opt('grep'));
// --ids <file>: only the queries whose ids (model/family/key) the file lists, one a line.
const dataDir = opt('data'), goldenDir = opt('goldens');
if (dataDir && !opt('model')) throw new Error('--data needs --model');
const ids = opt('ids') && new Set(readFileSync(opt('ids'), 'utf8').split(/\r?\n/).map(l => l.trim()).filter(Boolean));

const goldens = new Map();
const golden = q => {
  const k = `${q.model}/${q.family}`;
  if (!goldens.has(k)) goldens.set(k, loadGoldens(q.model, q.family, goldenDir && resolve(goldenDir)));
  return goldens.get(k)[q.id];
};
const queries = loadQueries({ model: opt('model') })
  .filter(q => !opt('family') || q.family === opt('family'))
  .map(q => ({ ...q, key: `${q.model}/${q.family}/${q.id}` }))
  .filter(q => !grep || grep.test(q.key))
  .filter(q => !ids || ids.has(q.key))
  // At a scale factor: the queries Power BI answered there (oracle/digest.mjs drops a timeout).
  .filter(q => !goldenDir || golden(q) !== undefined);

// --- the adapter ---

const dir = mkdtempSync(join(tmpdir(), 'dax-conformance-'));
const requestFile = join(dir, 'request.json');
// The adapter, over `list`: its answers by id, and its exit code. It answers in the request's order.
const runAdapter = list => new Promise((done, fail) => {
  writeFileSync(requestFile, JSON.stringify({
    version: 1,
    queries: list.map(q => ({
      id: q.key, model: resolve(dataDir ?? modelDir(q.model), 'model.bim'), data: resolve(dataDir ?? modelDir(q.model), 'data'), dax: q.dax, roles: q.roles,
    })),
  }));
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
  const say = () => console.error(`… ${answered}/${list.length} answered (${errors} with an error), ${Math.round((Date.now() - t0) / 1000)} s`);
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
// A crash (out of memory, a stack overflow) is the query it was answering not working, not every
// query after it: that query is the first without an answer; the adapter starts again on the rest.
const answers = new Map();
let adapterCode = 0;
for (let rest = queries; rest.length;) {
  const { map, code } = await runAdapter(rest);
  for (const [k, v] of map) answers.set(k, v);
  const left = rest.filter(q => !answers.has(q.key));
  if (code === 0 || !left.length) { adapterCode = code; break; }
  const crashed = left[0];
  console.error(`the adapter stopped (exit ${code}) on ${crashed.key}: that query does not work; going on with the ${left.length - 1} after it`);
  answers.set(crashed.key, { id: crashed.key, error: `the adapter stopped (exit ${code}) on this query` });
  rest = left.slice(1);
}

// --- comparing ---

// (tools/rows.mjs: as a multiset unless the query has an ORDER BY, numbers within 1e-9.)

function outcome(q) {
  const g = golden(q), a = answers.get(q.key) ?? { error: 'no answer from the adapter' };
  const no = detail => ({ match: false, detail });
  if (!g || g.hash !== q.hash) return no(`no Power BI answer for this version of the query yet (engine: ${a.error ?? `${a.rows?.length} rows`})`);
  if (g.error) {
    if (q.expect !== 'error') return no(`Power BI rejects the query, which does not say expect: error: ${g.error}`);
    return a.error ? { match: true } : no(`rows where Power BI raises: ${g.error}`);
  }
  if (a.error) return no(a.error);
  // Several EVALUATEs: each result Power BI's, in order.
  if (g.results) {
    if (!Array.isArray(a.results) || a.results.length !== g.results.length) return no(`${g.results.length} results (one for each EVALUATE), got ${a.results?.length ?? 1}`);
    for (let i = 0; i < g.results.length; i++) {
      const x = a.results[i], w = g.results[i];
      if (!Array.isArray(x.rows) || x.columns?.length !== w.columns.length) return no(`result ${i + 1}: the answer does not have the shape of the table`);
      if (w.digest) {
        if (x.rows.length !== w.n || digestRows(x.rows, ordered(q.dax)) !== w.digest) return no(`result ${i + 1}: ${x.rows.length} rows, not Power BI's ${w.n} (their hash)`);
        continue;
      }
      if (!sameRows(x.rows, w.rows, ordered(q.dax))) return no(`result ${i + 1}: got ${JSON.stringify(x.rows).slice(0, 300)}\n    want ${JSON.stringify(w.rows).slice(0, 300)}`);
    }
    return { match: true };
  }
  if (!Array.isArray(a.rows) || !Array.isArray(a.columns) || a.columns.length !== g.columns.length
    || !a.rows.every(row => Array.isArray(row) && row.length === g.columns.length)) return no('the answer does not have the shape of a table');
  // Power BI's answer kept as its count of rows and their hash (tools/rows.mjs digestRows).
  if (g.digest) {
    if (a.rows.length !== g.n) return no(`${a.rows.length} rows, Power BI ${g.n}`);
    return digestRows(a.rows, ordered(q.dax)) === g.digest ? { match: true } : no(`${g.n} rows, not Power BI's (their hash)`);
  }
  if (sameRows(a.rows, g.rows, ordered(q.dax))) return { match: true };
  return no(`got ${JSON.stringify(a.rows).slice(0, 400)}\n    want ${JSON.stringify(g.rows).slice(0, 400)}`);
}

const report = queries.map(q => {
  const o = outcome(q);
  return { id: q.key, outcome: o.match ? 'match' : 'notMatch', detail: o.detail ?? null };
});
const notMatch = report.filter(q => q.outcome === 'notMatch');
for (const q of notMatch) console.log(`NOT MATCH ${q.id}: ${q.detail}`);
const total = { match: report.length - notMatch.length, notMatch: notMatch.length };
console.log(`match ${total.match}, not match ${total.notMatch}`);
if (opt('answers')) writeFileSync(opt('answers'), JSON.stringify(Object.fromEntries(queries.map(q => {
  const { id, ...a } = answers.get(q.key) ?? { error: 'no answer from the adapter' };
  return [q.key, { ordered: ordered(q.dax), ...a }];
}))));
if (opt('report')) writeFileSync(opt('report'), JSON.stringify({ total, queries: report }, null, 1));
process.exit(adapterCode !== 0 || !report.length || total.notMatch ? 1 : 0);

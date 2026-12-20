// Runs the suite against an engine through its adapter, and holds each answer against Power
// BI's (golden/). The engine is a black box: the runner knows only the adapter protocol
// (CONTRACT.md).
//
//   node runner/run.mjs --adapter "<command>" [--model m] [--family f] [--grep regex] [--ids file] [--probes] [--report report.json] [--answers answers.json]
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
import { sameRows, ordered, digestRows, explainRows } from '../tools/rows.mjs';
import { parseAnswer, stringifyAnswer } from '../tools/answers.mjs';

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
// --probes: the probes (conformance/probes/) only, held to their goldens, to see what dax-sql
// answers of what Power BI said; they are not the suite.
const queries = loadQueries({ model: opt('model'), probes: args.includes('--probes') })
  .filter(q => !!q.probe === args.includes('--probes'))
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
// An answer to a query whose Power BI answer is a count and hash: its rows made the same at once
// (a row of another width than Power BI's: a count of -1, not the same).
const byKey = new Map(queries.map(q => [q.key, q]));
const digestOf = (rows, width, q) => (rows.every(r => Array.isArray(r) && r.length === width)
  ? { n: rows.length, digest: digestRows(rows, ordered(q.dax)) } : { n: -1, digest: null });
const compact = a => {
  const q = byKey.get(a.id), g = q && golden(q);
  if (!g || a.error) return a;
  if (g.digest && Array.isArray(a.rows)) return { ...a, rows: [], digested: digestOf(a.rows, g.columns.length, q) };
  if (g.results && Array.isArray(a.results)) {
    return { ...a, results: a.results.map((x, i) => (g.results[i]?.digest && Array.isArray(x.rows)
      ? { ...x, rows: [], digested: digestOf(x.rows, g.results[i].columns.length, q) } : x)) };
  }
  return a;
};
const runAdapter = list => new Promise((done, fail) => {
  writeFileSync(requestFile, JSON.stringify({
    version: 1,
    queries: list.map(q => ({
      id: q.key, model: resolve(dataDir ?? modelDir(q.model), 'model.bim'), data: resolve(dataDir ?? modelDir(q.model), 'data'), dax: q.dax, roles: q.roles,
    })),
  }));
  const child = spawn(`${adapter} "${requestFile}"`, { shell: true, stdio: ['ignore', 'pipe', 'inherit'] });
  // Each answer as its line ends: parsed, and one Power BI kept as a count and hash (an answer of
  // millions of rows at a scale factor) made that at once, so no answer's rows outlive their line.
  // (All of stdout in one string runs past V8's longest string at SF1.)
  const map = new Map();
  const take = line => {
    if (!line.trim()) return;
    let a;
    try { a = parseAnswer(line); } catch (err) { console.error(`invalid adapter JSON: ${err.message}`); return; }
    if (!a?.id) return;
    answered++;
    if (a.error) errors++;
    map.set(a.id, compact(a));
  };
  // Progress, on stderr every 15 s: the queries answered so far, those with an error, the time.
  const t0 = Date.now();
  let answered = 0, errors = 0, pending = [];
  child.stdout.on('data', d => {
    let at = 0;
    for (let i = d.indexOf(10); i >= 0; i = d.indexOf(10, at)) {
      pending.push(d.subarray(at, i));
      take(Buffer.concat(pending).toString('utf8'));
      pending = [];
      at = i + 1;
    }
    if (at < d.length) pending.push(d.subarray(at));
  });
  const say = () => console.error(`… ${answered}/${list.length} answered (${errors} with an error), ${Math.round((Date.now() - t0) / 1000)} s`);
  const tick = setInterval(say, 15000);
  child.on('error', fail);
  child.on('close', code => {
    clearInterval(tick);
    if (pending.length) take(Buffer.concat(pending).toString('utf8'));
    if (Date.now() - t0 > 15000) say();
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

// An error that is no rejection of the query (expect: error): an engine saying it does not
// compile it yet ("does not work yet"; an ERROR that is Power BI's own, a date too old to
// carry, is a rejection), INPUT, TOO_LARGE or CATALOG, a timeout, no answer.
const NO_REJECTION = /^ERROR: .*does not work yet|^(INPUT|TOO_LARGE|CATALOG|ETIMEOUT): |^timeout|^no answer from the adapter|^the adapter stopped|^the Polars worker ended/i;

function outcome(q) {
  const g = golden(q), a = answers.get(q.key) ?? { error: 'no answer from the adapter' };
  // kind: differs (an answer, not Power BI's), error (no answer: the engine or the runner says why)
  // or timeout (for site-results.mjs, the site's Engines tab).
  const no = (detail, kind = 'error') => ({ match: false, detail, kind: kind === 'error' && /^(ETIMEOUT: )?timeout/i.test(detail) ? 'timeout' : kind });
  // A wrong answer: what differs in words on the first line, the rows themselves after it.
  const differs = (prefix, got, want) => no(`${prefix}${explainRows(got, want.rows, want.columns, ordered(q.dax))}\n    got ${stringifyAnswer(got).slice(0, 400)}\n    want ${stringifyAnswer(want.rows).slice(0, 400)}`, 'differs');
  if (!g || g.hash !== q.hash) return no(`no Power BI answer for this version of the query yet (engine: ${a.error ?? `${a.rows?.length} rows`})`);
  if (g.error) {
    if (q.expect !== 'error') return no(`Power BI rejects the query, which does not say expect: error: ${g.error}`);
    if (!a.error) return no(`rows where Power BI raises: ${g.error}`, 'differs');
    // The engine rejects it too: its own error. Not a query it does not compile yet, a call it
    // does not take, a timeout or an adapter that gave no answer: none is the rule of DAX.
    return NO_REJECTION.test(a.error) ? no(`${a.error} (Power BI raises: ${g.error})`) : { match: true };
  }
  if (a.error) return no(a.error);
  // Several EVALUATEs: each result Power BI's, in order.
  if (g.results) {
    if (!Array.isArray(a.results) || a.results.length !== g.results.length) return no(`${g.results.length} results (one for each EVALUATE), got ${a.results?.length ?? 1}`, 'differs');
    for (let i = 0; i < g.results.length; i++) {
      const x = a.results[i], w = g.results[i];
      if (!Array.isArray(x.rows) || x.columns?.length !== w.columns.length) return no(`result ${i + 1}: the answer does not have the shape of the table`);
      if (w.digest) {
        const d = x.digested ?? digestOf(x.rows, w.columns.length, q);
        if (d.n !== w.n) return no(`result ${i + 1}: Power BI has ${w.n} rows, the engine ${d.n}`, 'differs');
        if (d.digest !== w.digest) return no(`result ${i + 1}: ${d.n} rows, not Power BI's (their hash)`, 'differs');
        continue;
      }
      if (!sameRows(x.rows, w.rows, ordered(q.dax))) return differs(`result ${i + 1}: `, x.rows, w);
    }
    return { match: true };
  }
  if (!Array.isArray(a.rows) || !Array.isArray(a.columns) || a.columns.length !== g.columns.length
    || !a.rows.every(row => Array.isArray(row) && row.length === g.columns.length)) return no('the answer does not have the shape of a table');
  // Power BI's answer kept as its count of rows and their hash (tools/rows.mjs digestRows).
  if (g.digest) {
    const d = a.digested ?? digestOf(a.rows, g.columns.length, q);
    if (d.n !== g.n) return no(`Power BI has ${g.n} rows, the engine ${d.n}`, 'differs');
    return d.digest === g.digest ? { match: true } : no(`${g.n} rows, not Power BI's (their hash)`, 'differs');
  }
  if (sameRows(a.rows, g.rows, ordered(q.dax))) return { match: true };
  return differs('', a.rows, g);
}

const report = queries.map(q => {
  const o = outcome(q);
  return { id: q.key, outcome: o.match ? 'match' : 'notMatch', detail: o.detail ?? null, ...(o.match ? {} : { kind: o.kind }) };
});
const notMatch = report.filter(q => q.outcome === 'notMatch');
for (const q of notMatch) console.log(`NOT MATCH ${q.id}: ${q.detail}`);
const total = { match: report.length - notMatch.length, notMatch: notMatch.length };
console.log(`match ${total.match}, not match ${total.notMatch}`);
if (opt('answers')) writeFileSync(opt('answers'), stringifyAnswer(Object.fromEntries(queries.map(q => {
  const { id, ...a } = answers.get(q.key) ?? { error: 'no answer from the adapter' };
  return [q.key, { ordered: ordered(q.dax), ...a }];
}))));
if (opt('report')) writeFileSync(opt('report'), JSON.stringify({ total, queries: report }, null, 1));
process.exit(adapterCode !== 0 || !report.length || total.notMatch ? 1 : 0);

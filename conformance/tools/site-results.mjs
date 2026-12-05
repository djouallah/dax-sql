// The engines' results for the site's engines tab: each engine's latest report from CI (the
// runner's --report JSON, downloaded by pages.yml into a folder of each artifact), as one
// results.json: for each engine how many queries match Power BI's answer, and the ones that do not
// (of them, how many ran out of time: no answer at all).
//
//   node conformance/tools/site-results.mjs <artifacts dir> <out.json>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [dir, out] = process.argv.slice(2);
const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);

// One for each engine, its version the one CI runs (none for a service), with the query plan it is given (DuckDB and Polars unnest the correlated plan
// themselves; the others are given it unnested, src/passes/unnest.js).
const ENGINES = [
  { engine: 'DuckDB', path: 'correlated', version: '2.0.1', artifact: 'plan-report', report: 'plan-correlated.json' },
  { engine: 'Fabric DWH', path: 'unnested by the compiler', version: '', artifact: 'tsql-report', report: 'tsql.json' },
  { engine: 'Polars', path: 'correlated', version: 'main', artifact: 'polars-report', report: 'polars.json' },
  { engine: 'DataFusion', path: 'unnested by the compiler', version: '56', artifact: 'datafusion-report', report: 'datafusion.json' },
];

// A query the engine did not answer in time: the adapters' errors that start with "timeout" (T-SQL's
// driver: "ETIMEOUT: Timeout: ...").
const timedOut = d => /^(ETIMEOUT: )?timeout/i.test(d);
const rows = [];
for (const e of ENGINES) {
  const r = read(join(dir, e.artifact, e.report));
  if (!r) continue;
  // (A report from before the runner scored match or not match: its other outcomes are not matches.)
  const misses = r.queries.filter(q => q.outcome !== 'match')
    .map(q => ({ id: q.id, detail: String(q.detail ?? '').split('\n')[0].slice(0, 300), timeout: timedOut(String(q.detail ?? '')) }));
  rows.push({ engine: e.engine, version: e.version, path: e.path, ids: r.queries.map(q => q.id), match: r.queries.length - misses.length, notMatch: misses.length, timeout: misses.filter(m => m.timeout).length, misses });
}
// The suite: every query any engine's report has. One an engine's report lacks is not run there
// (its run is older than the query, or the run does not take it).
const suite = [...new Set(rows.flatMap(r => r.ids))];
for (const r of rows) {
  const ran = new Set(r.ids);
  const notRun = suite.filter(id => !ran.has(id));
  delete r.ids;
  Object.assign(r, { queries: suite.length, notRun: notRun.length });
  r.misses.push(...notRun.map(id => ({ id, detail: 'not run on this engine', notRun: true })));
}
// Power BI first: the answers the others are held to.
if (rows.length) rows.unshift({ engine: 'Power BI', version: '', path: 'n/a', reference: true, queries: suite.length, match: suite.length, notMatch: 0, timeout: 0, notRun: 0, misses: [] });
// One line per engine for the README's badges (shields.io reads a path, not a filter).
const n = x => x.toLocaleString('en-US');
const badges = Object.fromEntries(rows.map(r => [r.engine.replace(/\W/g, ''), `${n(r.match)} of ${n(r.queries)} match, ${n(r.notMatch)} do not${r.notRun ? `, ${n(r.notRun)} not run` : ''}`]));
writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), engines: rows, badges }));
console.log(`${rows.length} engines: ${rows.map(r => `${r.engine} ${r.match}/${r.queries}`).join('; ')}`);

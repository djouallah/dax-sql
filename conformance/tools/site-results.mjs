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
  rows.push({ engine: e.engine, version: e.version, path: e.path, queries: r.queries.length, match: r.queries.length - misses.length, notMatch: misses.length, timeout: misses.filter(m => m.timeout).length, misses });
}
// Power BI first: the answers the others are held to.
const suite = Math.max(0, ...rows.map(r => r.queries));
if (rows.length) rows.unshift({ engine: 'Power BI', version: '', path: 'n/a', reference: true, queries: suite, match: suite, notMatch: 0, timeout: 0, misses: [] });
// One line per engine for the README's badges (shields.io reads a path, not a filter).
const n = x => x.toLocaleString('en-US');
const badges = Object.fromEntries(rows.map(r => [r.engine.replace(/\W/g, ''), `${n(r.match)} of ${n(r.queries)} match, ${n(r.notMatch)} do not`]));
writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), engines: rows, badges }));
console.log(`${rows.length} engines: ${rows.map(r => `${r.engine} ${r.match}/${r.queries}`).join('; ')}`);

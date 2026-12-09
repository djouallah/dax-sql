// The engines' results for the site's engines tab: each engine's latest report from CI (the
// runner's --report JSON, downloaded by pages.yml into a folder of each artifact), as one
// results.json: for each engine how many queries match Power BI's answer, and the ones that do not
// (of them, how many ran out of time: no answer at all).
//
//   node conformance/tools/site-results.mjs <artifacts dir> <out.json>
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { QUERIES as SQLBI_QUERIES } from './sqlbi/queries.mjs';

const [dir, out] = process.argv.slice(2);
const read = p => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
const sqlbiDax = new Map(SQLBI_QUERIES.map(q => [q.id, q.dax.trim()]));
const queryText = id => {
  for (const ext of ['.dax', '.sql']) {
    const p = join('conformance', 'queries', `${id}${ext}`);
    if (existsSync(p)) return readFileSync(p, 'utf8').trim().slice(0, 1500);
  }
  return null;
};

// One for each engine, its version the one CI runs (none for a service), with the query plan it is given (DuckDB unnests the correlated plan
// itself; the others are given it unnested, src/passes/unnest.js).
const ENGINES = [
  { engine: 'DuckDB', path: 'correlated', pathDetail: 'Correlated plan (LATERAL / subqueries); DuckDB unnests it itself', version: '2.0.1', artifact: 'plan-report', report: 'plan-correlated.json', times: 'duckdb-correlated-times.json', scaleArtifact: 'scale-report-duckdb', scaleReport: 'duckdb.json', sqlbiArtifact: 'sqlbi-report-duckdb', sqlbiReport: 'duckdb.json', sqlbiStorage: 'Local' },
  { engine: 'Fabric DWH', path: 'temp tables', pathDetail: 'Unnested by the compiler; multi-read CTEs materialized into temp tables', version: '', artifact: 'tsql-report', report: 'tsql.json', times: 'tsql-times.json', scaleArtifact: 'scale-report-tsql', scaleReport: 'tsql.json', sqlbiArtifact: 'sqlbi-report-tsql', sqlbiReport: 'tsql.json', sqlbiStorage: 'OneLake' },
  { engine: 'Polars', path: 'unnested', pathDetail: 'Unnested by the compiler; CTEs for deep nesting', version: 'main', artifact: 'polars-report', report: 'polars.json', times: 'polars-times.json', scaleArtifact: 'scale-report-polars', scaleReport: 'polars.json', sqlbiArtifact: 'sqlbi-report-polars', sqlbiReport: 'polars.json', sqlbiStorage: 'Local' },
  { engine: 'DataFusion', path: 'unnested', pathDetail: 'Unnested by the compiler; CTEs for deep nesting', version: 'main', artifact: 'datafusion-report', report: 'datafusion.json', times: 'times.json', scaleArtifact: 'scale-report-datafusion', scaleReport: 'datafusion.json', sqlbiArtifact: 'sqlbi-report-datafusion', sqlbiReport: 'datafusion.json', sqlbiStorage: 'Local' },
];

// A query the engine did not answer in time: the adapters' errors that start with "timeout" (T-SQL's
// driver: "ETIMEOUT: Timeout: ...").
const timedOut = d => /^(ETIMEOUT: )?timeout/i.test(d);
const pctOf = (arr, p) => (arr.length ? Math.round(arr[Math.min(arr.length - 1, Math.floor(arr.length * p))]) : null);
const rows = [];
for (const e of ENGINES) {
  const r = read(join(dir, e.artifact, e.report));
  if (!r) continue;
  const tm = read(join(dir, e.artifact, e.times));
  let maxSqlBytes = null, maxSqlId = null;
  if (Array.isArray(tm)) {
    for (const x of tm) {
      if (typeof x.bytes === 'number' && (maxSqlBytes == null || x.bytes > maxSqlBytes)) {
        maxSqlBytes = x.bytes;
        maxSqlId = x.id ?? null;
      }
    }
  }
  const sc = e.scaleArtifact ? read(join(dir, e.scaleArtifact, e.scaleReport)) : null;
  const answered = Array.isArray(sc)
    ? sc.filter(x => typeof x.ms === 'number' && !x.error && !x.compileError && !x.daxError && (!x.outcome || x.outcome === 'same' || x.outcome === 'differs'))
    : [];
  const ms = answered.map(x => x.ms).sort((a, b) => a - b);
  const p90Ms = pctOf(ms, 0.9), p99Ms = pctOf(ms, 0.99);
  const sb = e.sqlbiArtifact ? read(join(dir, e.sqlbiArtifact, e.sqlbiReport)) : null;
  let sqlbi = null;
  if (Array.isArray(sb) && sb.length) {
    const sbOk = sb.filter(x => x.outcome === 'same');
    const sbMs = sbOk.map(x => x.ms).filter(v => typeof v === 'number').sort((a, b) => a - b);
    const sbFails = sb.filter(x => x.outcome !== 'same').map(x => ({
      id: x.id,
      detail: String(x.error || x.detail || x.outcome).split('\n')[0].slice(0, 400),
      dax: sqlbiDax.get(x.id) ?? null,
    }));
    sqlbi = { storage: e.sqlbiStorage, pass: sbOk.length, total: sb.length, p90Ms: pctOf(sbMs, 0.9), p99Ms: pctOf(sbMs, 0.99), fails: sbFails };
  }
  // (A report from before the runner scored match or not match: its other outcomes are not matches.)
  const misses = r.queries.filter(q => q.outcome !== 'match')
    .map(q => ({ id: q.id, kind: q.kind ?? null, detail: String(q.detail ?? '').split('\n')[0].slice(0, 400), dax: queryText(q.id), timeout: q.kind ? q.kind === 'timeout' : timedOut(String(q.detail ?? '')) }));
  rows.push({ engine: e.engine, version: e.version, path: e.path, pathDetail: e.pathDetail, queries: r.queries.length, match: r.queries.length - misses.length, notMatch: misses.length, p90Ms, p99Ms, maxSqlBytes, maxSqlId, sqlbi, misses });
}
// One line per engine for the README's badges (shields.io reads a path, not a filter).
const n = x => x.toLocaleString('en-US');
const badges = Object.fromEntries(rows.map(r => [r.engine.replace(/\W/g, ''), `${n(r.match)} of ${n(r.queries)} match, ${n(r.notMatch)} do not`]));
writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), engines: rows, badges }));
console.log(`${rows.length} engines: ${rows.map(r => `${r.engine} ${r.match}/${r.queries}`).join('; ')}`);

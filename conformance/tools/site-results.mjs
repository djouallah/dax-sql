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

// Contoso V2 10M (50 SQLBI DAX Patterns queries): pure compiled SQL vs native data-aware
// extension vs hand-written SQL floors (Local Parquet and OneLake / Fabric DWH).
const BENCHMARKS = [
  { engine: 'DuckDB (hand SQL)', version: '2.0.1', mode: 'hand SQL', modeDetail: 'Hand-written optimal DuckDB SQL for all 50 Contoso V2 10M queries (local floor)', storage: 'Local', isFloor: true, artifact: 'sqlbi-report-hand-duckdb', report: 'hand-duckdb.json' },
  { engine: 'DuckDB (dax_sql ext)', version: '0.1.3', mode: 'native extension', modeDetail: 'Native DuckDB C++ extension (dax-sql-duckdb): automatic orphans, tableRows, cached dims & key probes', storage: 'Local', isFloor: false, artifact: 'sqlbi-report-duckdb-ext', report: 'duckdb-ext.json' },
  { engine: 'DuckDB', version: '2.0.1', mode: 'pure SQL', modeDetail: 'Pure compiled DuckDB SQL (correlated plan), no engine hints', storage: 'Local', isFloor: false, artifact: 'sqlbi-report-duckdb', report: 'duckdb.json' },
  { engine: 'Polars', version: 'main', mode: 'pure SQL', modeDetail: 'Pure compiled Polars SQL (unnested plan)', storage: 'Local', isFloor: false, artifact: 'sqlbi-report-polars', report: 'polars.json' },
  { engine: 'DataFusion', version: 'main', mode: 'pure SQL', modeDetail: 'Pure compiled DataFusion SQL (unnested plan)', storage: 'Local', isFloor: false, artifact: 'sqlbi-report-datafusion', report: 'datafusion.json' },
  { engine: 'Fabric DWH (hand T-SQL)', version: '', mode: 'hand T-SQL', modeDetail: 'Hand-written optimal T-SQL on Fabric Data Warehouse for all 50 Contoso V2 10M queries (OneLake floor)', storage: 'OneLake', isFloor: true, artifact: 'sqlbi-report-hand-tsql', report: 'hand-tsql.json' },
  { engine: 'Fabric DWH', version: '', mode: 'pure T-SQL', modeDetail: 'Pure compiled T-SQL (unnested + temp tables) on Fabric Data Warehouse', storage: 'OneLake', isFloor: false, artifact: 'sqlbi-report-tsql', report: 'tsql.json' },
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

// Build dedicated Contoso V2 10M benchmark rows, referencing each storage group's hand-written floor.
const floorByStorage = new Map();
for (const b of BENCHMARKS) {
  if (!b.isFloor) continue;
  const sb = read(join(dir, b.artifact, b.report));
  if (Array.isArray(sb) && sb.length) {
    floorByStorage.set(b.storage, new Map(sb.filter(x => x.outcome === 'same' && typeof x.ms === 'number').map(x => [x.id, x.ms])));
  }
}
const benchmarks = [];
for (const b of BENCHMARKS) {
  const sb = read(join(dir, b.artifact, b.report));
  if (!Array.isArray(sb) || !sb.length) continue;
  const sbOk = sb.filter(x => x.outcome === 'same');
  const sbMs = sbOk.map(x => x.ms).filter(v => typeof v === 'number').sort((a, b2) => a - b2);
  const totalMs = sbMs.reduce((s, v) => s + v, 0);
  const floorMap = floorByStorage.get(b.storage) ?? null;
  let vsFloor = null;
  if (b.isFloor) {
    vsFloor = 1;
  } else if (floorMap) {
    let engSum = 0, flrSum = 0;
    for (const x of sbOk) {
      if (typeof x.ms === 'number' && floorMap.has(x.id)) {
        engSum += x.ms;
        flrSum += floorMap.get(x.id);
      }
    }
    if (flrSum > 0) vsFloor = Math.round((engSum / flrSum) * 100) / 100;
  }
  const fails = sb.filter(x => x.outcome !== 'same').map(x => ({
    id: x.id,
    detail: String(x.error || x.detail || x.outcome).split('\n')[0].slice(0, 400),
    dax: sqlbiDax.get(x.id) ?? null,
  }));
  const queries = sb.map(x => ({
    id: x.id,
    group: x.group ?? '',
    ms: typeof x.ms === 'number' ? x.ms : null,
    floorMs: floorMap?.get(x.id) ?? null,
    outcome: x.outcome,
    ...(x.outcome !== 'same' ? { detail: String(x.error || x.detail || x.outcome).split('\n')[0].slice(0, 400), dax: sqlbiDax.get(x.id) ?? null } : {}),
  }));
  benchmarks.push({
    engine: b.engine, version: b.version, mode: b.mode, modeDetail: b.modeDetail,
    storage: b.storage, isFloor: b.isFloor,
    pass: sbOk.length, total: sb.length, totalMs,
    p50Ms: pctOf(sbMs, 0.5), p90Ms: pctOf(sbMs, 0.9), p99Ms: pctOf(sbMs, 0.99),
    vsFloor, queries, fails,
  });
}

writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), engines: rows, benchmarks, badges }));
console.log(`${rows.length} engines: ${rows.map(r => `${r.engine} ${r.match}/${r.queries}`).join('; ')} | ${benchmarks.length} Contoso 10M benchmarks`);

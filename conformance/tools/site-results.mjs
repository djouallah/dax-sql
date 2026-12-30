// The engines' results for the site's engines tab: each engine's latest report from CI (the
// runner's --report JSON, downloaded by pages.yml into a folder of each artifact), as one
// results.json: for each engine how many queries match Power BI's answer, and the ones that do not
// (of them, how many ran out of time: no answer at all).
//
//   node conformance/tools/site-results.mjs <artifacts dir> <out.json>
//
// Beside it, engines.svg: the README's badges, one for each engine there are results of.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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

// One for each engine, its version the one CI runs (none for a service), with the query plan it is given (one plan for
// all, unnested: src/passes/unnest.js).
const ENGINES = [
  { engine: 'DuckDB', path: 'unnested', pathDetail: 'Unnested by the compiler', version: '2.0.1', artifact: 'dax-sql-report', report: 'dax-sql.json', times: 'duckdb-times.json', ossieArtifact: 'ossie-report-duckdb', ossieReport: 'ossie-duckdb.json', scaleArtifact: 'scale-report-duckdb', scaleReport: 'duckdb.json', sqlbiArtifact: 'sqlbi-iceberg-10m-duckdb', sqlbiReport: 'duckdb.json', sqlbiStorage: 'OneLake Iceberg' },
  { engine: 'Fabric DWH', path: 'temp tables', pathDetail: 'Unnested by the compiler; multi-read CTEs materialized into temp tables', version: '', artifact: 'tsql-report', report: 'tsql.json', times: 'tsql-times.json', ossieArtifact: 'tsql-report', ossieReport: 'ossie-tsql.json', scaleArtifact: 'scale-report-tsql', scaleReport: 'tsql.json' },
  { engine: 'Polars', path: 'unnested', pathDetail: 'Unnested by the compiler; CTEs for deep nesting', version: 'main', artifact: 'polars-report', report: 'polars.json', times: 'polars-times.json', ossieArtifact: 'polars-report', ossieReport: 'ossie-polars.json', scaleArtifact: 'scale-report-polars', scaleReport: 'polars.json', sqlbiArtifact: 'sqlbi-iceberg-10m-polars', sqlbiReport: 'polars.json', sqlbiStorage: 'OneLake Iceberg' },
  { engine: 'LakeSail', path: 'unnested', pathDetail: 'Unnested by the compiler; Spark SQL (strict ANSI) on LakeSail Sail', version: '0.8', artifact: 'sparksql-report', report: 'sparksql.json', times: 'sparksql-times.json', ossieArtifact: 'sparksql-report', ossieReport: 'ossie-sparksql.json', scaleArtifact: 'scale-report-sparksql', scaleReport: 'sparksql.json', sqlbiArtifact: 'sqlbi-iceberg-10m-sparksql', sqlbiReport: 'sparksql.json', sqlbiStorage: 'OneLake Iceberg' },
];

// Iceblood is its latest release, whichever that was when the run installed it: the version the run
// wrote beside its report (the runs before they wrote one: 0.3.0).
const icebloodVersion = artifact => {
  const p = join(dir, artifact, 'iceblood-version.txt');
  return existsSync(p) ? readFileSync(p, 'utf8').trim() : '0.3.0';
};
// Only complete, unfiltered runs produce iceblood-report. Publish both tables or neither.
const iceblood = read(join(dir, 'iceblood-report', 'iceblood.json'));
const icebloodOssie = read(join(dir, 'iceblood-report', 'ossie-iceblood.json'));
const icebloodMatches = icebloodOssie?.allPlansMatch && [iceblood, icebloodOssie].every(r =>
  r?.queries?.length && r.queries.every(q => q.outcome === 'match'));
if (icebloodMatches) {
  ENGINES.push({ engine: 'Iceblood', path: 'unnested', pathDetail: 'Unchanged DuckDB SQL executed by Iceblood', version: icebloodVersion('iceblood-report'), artifact: 'iceblood-report', report: 'iceblood.json', times: 'iceblood-times.json', ossieArtifact: 'iceblood-report', ossieReport: 'ossie-iceblood.json', sqlbiArtifact: 'sqlbi-iceberg-10m-iceblood', sqlbiReport: 'iceblood.json', sqlbiStorage: 'OneLake Iceberg' });
}

// Contoso V2 10M (50 SQLBI DAX Patterns queries): auto-generated SQL from DAX on
// Iceberg tables in OneLake, each engine's time against Iceblood's.
const BENCHMARKS = [
  ...(icebloodMatches ? [{ engine: 'Iceblood', version: icebloodVersion('sqlbi-iceberg-10m-iceblood'), modeDetail: 'Auto-generated DuckDB SQL from DAX, unchanged, on Iceblood (unnested plan)', storage: 'OneLake Iceberg', isFloor: true, artifact: 'sqlbi-iceberg-10m-iceblood', report: 'iceblood.json' }] : []),
  { engine: 'DuckDB', version: '2.0.1', modeDetail: 'Auto-generated DuckDB SQL from DAX (unnested plan)', storage: 'OneLake Iceberg', isFloor: false, artifact: 'sqlbi-iceberg-10m-duckdb', report: 'duckdb.json' },
  { engine: 'DuckDB (facts known)', version: '2.0.1', modeDetail: 'Auto-generated DuckDB SQL from DAX, compiled after one factsCheck() of the data (which keys have no row), as a host does; the check is not in the times', storage: 'OneLake Iceberg', isFloor: false, artifact: 'sqlbi-iceberg-10m-duckdb-facts', report: 'duckdb-facts.json' },
  { engine: 'Polars', version: 'main', modeDetail: 'Auto-generated Polars SQL from DAX (unnested plan)', storage: 'OneLake Iceberg', isFloor: false, artifact: 'sqlbi-iceberg-10m-polars', report: 'polars.json' },
  { engine: 'LakeSail', version: '0.8', modeDetail: 'Auto-generated Spark SQL (strict ANSI) from DAX on LakeSail Sail (unnested plan)', storage: 'OneLake Iceberg', isFloor: false, artifact: 'sqlbi-iceberg-10m-sparksql', report: 'sparksql.json' },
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
// One line per engine for the badges of the READMEs published on npm (shields.io reads a path, not a filter).
const n = x => x.toLocaleString('en-US');
const badges = Object.fromEntries(rows.map(r => [r.engine.replace(/\W/g, ''), `${n(r.match)} of ${n(r.queries)} match, ${n(r.notMatch)} do not`]));

// Build dedicated Contoso V2 10M benchmark rows, referencing each storage group's baseline (isFloor).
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
    engine: b.engine, version: b.version, modeDetail: b.modeDetail,
    storage: b.storage, isFloor: b.isFloor,
    pass: sbOk.length, total: sb.length, totalMs,
    p50Ms: pctOf(sbMs, 0.5), p90Ms: pctOf(sbMs, 0.9), p99Ms: pctOf(sbMs, 0.99),
    vsFloor, queries, fails,
  });
}

// OSSIE_SQL_2026 expression conformance per engine (conformance/ossie/run.mjs).
const ossie = [];
for (const e of ENGINES) {
  const o = e.ossieArtifact ? read(join(dir, e.ossieArtifact, e.ossieReport)) : null;
  if (!o || !Array.isArray(o.queries)) continue;
  const misses = o.queries.filter(q => q.outcome !== 'match').map(q => ({
    id: q.id,
    kind: q.kind ?? null,
    detail: String(q.detail ?? '').split('\n')[0].slice(0, 400),
    sql: q.ossieSql ?? null,
    timeout: q.kind ? q.kind === 'timeout' : timedOut(String(q.detail ?? '')),
  }));
  ossie.push({
    engine: e.engine, version: e.version, path: e.path, pathDetail: e.pathDetail,
    queries: o.queries.length, match: o.queries.length - misses.length, notMatch: misses.length,
    maxSqlBytes: o.maxSqlBytes ?? null, maxSqlId: o.maxSqlId ?? null, misses,
  });
}

// The README's badges as one image, in rows no wider than GitHub's column.
const enginesSvg = engines => {
  const width = text => Math.round(text.length * 6.6) + 12;
  let x = 0, y = 0, right = 0;
  const badges = engines.map(r => {
    const label = r.engine, text = `${n(r.match)} of ${n(r.queries)} match`;
    const a = width(label), b = width(text);
    if (x && x + a + b > 780) { x = 0; y += 26; }
    const g = `<g transform="translate(${x} ${y})"><rect width="${a + b}" height="20" rx="3" fill="#0b6fa4"/><path d="M3 0h${a - 3}v20H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="#444"/>`
      + `<text x="${a / 2}" y="14" textLength="${a - 12}">${label}</text><text x="${a + b / 2}" y="14" textLength="${b - 12}">${text}</text></g>`;
    x += a + b + 6;
    right = Math.max(right, x - 6);
    return g;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${right}" height="${y + 20}" viewBox="0 0 ${right} ${y + 20}" role="img" aria-label="Queries matching Power BI, by engine">`
    + `<g fill="#fff" text-anchor="middle" font-family="Verdana,DejaVu Sans,Geneva,sans-serif" font-size="11">${badges.join('')}</g></svg>\n`;
};
writeFileSync(join(dirname(out), 'engines.svg'), enginesSvg(rows));
writeFileSync(out, JSON.stringify({ built: new Date().toISOString(), engines: rows, ossie, benchmarks, sqlbiDax: Object.fromEntries(sqlbiDax), badges }));
console.log(`${rows.length} engines: ${rows.map(r => `${r.engine} ${r.match}/${r.queries}`).join('; ')} | ${ossie.length} Ossie SQL: ${ossie.map(r => `${r.engine} ${r.match}/${r.queries}`).join('; ')} | ${benchmarks.length} Contoso 10M benchmarks`);

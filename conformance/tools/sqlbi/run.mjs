// Runs the 50 canonical SQLBI DAX Patterns queries over SQLBI's Contoso V2 Parquet dataset
// (https://github.com/sql-bi/Contoso-Data-Generator-V2-Data, MIT License) on DuckDB, Iceblood
// (DuckDB's SQL, unchanged), Polars, or Spark SQL (LakeSail Sail).
//
//   node conformance/tools/sqlbi/run.mjs --engine duckdb|iceblood|polars|sparksql --parquet-dir <dir> | --iceberg <size>
//     [--answers <duckdb.json>] [--report <out.json>] [--timeout 120] [--facts]
// --iceberg: the tables upload-iceberg.py wrote, read through OneLake's Iceberg REST catalog
// (ONELAKE_WAREHOUSE=<workspace id>/<lakehouse id>, ONELAKE_TOKEN) in place of local Parquet.
// --facts (duckdb): compiled as a host does that ran factsCheck() on the data first and knows how
// many rows each table has (tableRows); the check's time is
// in the summary, not in the queries'.
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCompiler } from '../../../src/index.js';
import { tmslToModel } from '../../../formats/tmsl.js';
import { digestRows, explainRows, ordered, sameRows } from '../rows.mjs';
import { QUERIES } from './queries.mjs';
import { HAND_DUCKDB } from './hand-duckdb.mjs';
import { handTsql } from './hand-tsql.mjs';

const args = process.argv.slice(2);
const withFacts = args.includes('--facts');
const opt = (name, d) => { const i = args.indexOf(name); return i < 0 ? d : args.splice(i, 2)[1]; };
const engineName = opt('--engine', 'duckdb');
const parquetDir = opt('--parquet-dir', null);
const icebergSize = opt('--iceberg', null);
const answersFile = opt('--answers', null);
const reportFile = opt('--report', null);
const timeoutSec = Number(opt('--timeout', 120));
if (!parquetDir && !icebergSize && engineName !== 'tsql' && engineName !== 'hand-tsql') {
  throw new Error('usage: run.mjs --engine duckdb|hand-duckdb|iceblood|polars|sparksql|tsql|hand-tsql --parquet-dir <dir> | --iceberg <size> [--answers file] [--report file]');
}

const TABLES = ['sales', 'product', 'customer', 'store', 'date', 'currencyexchange'];
// Locate each table's parquet file or directory (SQLBI 100k/1m has <table>.parquet; 10m may have a folder or .parquet).
function findTable(dir, name) {
  const entries = readdirSync(dir);
  const exact = entries.find(e => e.toLowerCase() === `${name}.parquet`);
  if (exact) return resolve(dir, exact);
  const sub = entries.find(e => e.toLowerCase() === name && statSync(join(dir, e)).isDirectory());
  if (sub) return resolve(dir, sub);
  // Recurse one level (e.g. parquet-10m/sales.parquet).
  for (const e of entries) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) {
      const inner = findTable(p, name);
      if (inner) return inner;
    }
  }
  return null;
}
const tablePaths = parquetDir ? Object.fromEntries(TABLES.map(t => {
  const p = findTable(parquetDir, t);
  if (!p) throw new Error(`Could not find parquet for table "${t}" under ${parquetDir}`);
  return [t, p];
})) : {};

// The same tables in OneLake, and what every engine attaches their catalog with.
const ICEBERG_ENDPOINT = 'https://onelake.table.fabric.microsoft.com/iceberg';
const { ONELAKE_WAREHOUSE: warehouse, ONELAKE_TOKEN: token } = process.env;
if (icebergSize && !(warehouse && token)) throw new Error('--iceberg needs ONELAKE_WAREHOUSE and ONELAKE_TOKEN');
const icebergTables = icebergSize ? Object.fromEntries(TABLES.map(t => [t, `daxconf.sqlbi_${icebergSize}_iceberg_${t}`])) : null;

const bim = JSON.parse(readFileSync(new URL('./model.bim', import.meta.url), 'utf8'));
const model = tmslToModel(bim);
const isTsql = engineName === 'tsql' || engineName === 'hand-tsql';
const dialect = (engineName === 'duckdb' || engineName === 'hand-duckdb' || engineName === 'iceblood')
  ? 'duckdb' : engineName === 'polars' ? 'polars' : isTsql ? 'tsql' : 'sparksql';
const tsqlModel = opt('--tsql-model', 'sqlbi_10m');
const tsqlTable = name => `"daxconf"."${tsqlModel}_${name.toLowerCase()}"`;
const tableSource = dialect === 'tsql' ? (t => tsqlTable(t.source?.entity ?? t.name)) : undefined;
const tableRows = new Map();
const compiler = createCompiler(model, { dialect, ...(tableSource ? { tableSource } : {}), ...(withFacts ? { tableRows: t => tableRows.get(t.name.toLowerCase()) } : {}) });
const handTsqlMap = engineName === 'hand-tsql' ? handTsql(tsqlTable) : null;

const compileAll = () => QUERIES.map(q => {
  if (engineName === 'hand-duckdb') {
    const sql = HAND_DUCKDB[q.id];
    if (!sql) throw new Error(`Missing hand-duckdb SQL for ${q.id}`);
    return { ...q, sql, columns: [], ordered: ordered(q.dax), bytes: sql.length };
  }
  if (engineName === 'hand-tsql') {
    const sql = handTsqlMap[q.id];
    if (!sql) throw new Error(`Missing hand-tsql SQL for ${q.id}`);
    return { ...q, sql, columns: [], ordered: ordered(q.dax), bytes: sql.length };
  }
  const { sql, columns } = compiler.planSql(q.dax, { unnest: true });
  return { ...q, sql, columns: columns.map(c => c.name), ordered: ordered(q.dax), bytes: sql.length };
});
let compiled = compileAll(), factsMs = null;

const normCell = v => {
  if (v === null || v === undefined) return null;
  if (typeof v === 'bigint') return Number(v);
  if (typeof v === 'number') return Number.isFinite(v) ? v : String(v);
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}[T ]00:00:00/.test(v)) return v.slice(0, 10);
  if (typeof v === 'object' && typeof v.toString === 'function') {
    const s = v.toString();
    return /^\d{4}-\d{2}-\d{2}[T ]00:00:00/.test(s) ? s.slice(0, 10) : s;
  }
  return v;
};
const normRows = rows => rows.map(r => r.map(normCell));
// The files of a table, as DuckDB's read_parquet takes them.
const parquetSpec = p => (statSync(p).isDirectory() ? `${p.replace(/\\/g, '/')}/*.parquet` : p.replace(/\\/g, '/'));
// Each table's name and the FROM that DuckDB's SQL reads it with.
const sources = icebergTables
  ? Object.entries(icebergTables).map(([t, name]) => [t, `onelake.${name}`])
  : Object.entries(tablePaths).map(([t, p]) => [t, `read_parquet('${parquetSpec(p)}')`]);

let results = [];

if (engineName === 'duckdb' || engineName === 'hand-duckdb') {
  const require = createRequire(new URL('../../../package.json', import.meta.url));
  const { DuckDBInstance } = require('@duckdb/node-api');
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  if (icebergTables) {
    // (The azure extension's own transport fails OneLake's TLS handshake on Linux.)
    await con.run(`INSTALL iceberg; LOAD iceberg; INSTALL azure; LOAD azure;
      SET GLOBAL azure_transport_option_type = 'curl';
      CREATE SECRET onelake_storage (TYPE azure, PROVIDER access_token, ACCESS_TOKEN '${token}');
      ATTACH '${warehouse}' AS onelake (TYPE iceberg, URI '${ICEBERG_ENDPOINT}', TOKEN '${token}',
        ACCESS_DELEGATION_MODE 'none', MAX_TABLE_STALENESS '60 minutes')`);
  }
  for (const [t, from] of sources) await con.run(`CREATE VIEW "${t}" AS SELECT * FROM ${from}`);
  // Each table opened (and counted) before timing.
  for (const t of TABLES) tableRows.set(t, Number((await con.runAndReadAll(`SELECT COUNT(*) FROM "${t}"`)).getRows()[0][0]));
  if (withFacts) {
    const check = compiler.factsCheck(), t0 = performance.now();
    compiler.setFacts(check.read((await con.runAndReadAll(check.sql)).getRowsJS()[0]));
    factsMs = Math.round(performance.now() - t0);
    compiled = compileAll();
  }
  for (const q of compiled) {
    const timer = setTimeout(() => con.interrupt(), timeoutSec * 1000);
    const t0 = performance.now();
    try {
      const res = await con.runAndReadAll(q.sql);
      clearTimeout(timer);
      const ms = Math.round(performance.now() - t0);
      const rows = normRows(res.getRowsJS());
      results.push({
        id: q.id, group: q.group, ms, bytes: q.bytes, rows: rows.length,
        hash: digestRows(rows, q.ordered),
        ...(engineName === 'duckdb' && rows.length <= 5000 ? { data: rows } : {}),
        ...(engineName === 'hand-duckdb' ? { _rows: rows } : {}),
        outcome: 'same',
      });
    } catch (e) {
      clearTimeout(timer);
      results.push({ id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: /interrupt/i.test(e.message) ? 'timeout' : 'error', error: e.message.split('\n')[0] });
    }
  }
} else if (engineName === 'iceblood') {
  const { session } = await import('../../engines/dax-sql-iceblood/adapter.mjs');
  const setup = [
    ...(icebergTables ? [`ATTACH '${warehouse}' AS onelake (TYPE iceberg, URI '${ICEBERG_ENDPOINT}', TOKEN getenv('AZURE_STORAGE_TOKEN'))`] : []),
    ...sources.map(([t, from]) => `CREATE TEMP VIEW "${t}" AS SELECT * FROM ${from}`),
  ];
  const env = icebergTables ? { AZURE_STORAGE_ACCOUNT: 'onelake', AZURE_STORAGE_ENDPOINT: 'https://onelake.blob.fabric.microsoft.com', AZURE_STORAGE_TOKEN: token } : undefined;
  const s = session(setup, { workers: availableParallelism(), timeoutSec, env });
  try {
    for (const t of TABLES) await s.run(`SELECT COUNT(*) FROM "${t}"`);
    for (const q of compiled) {
      const t0 = performance.now();
      try {
        const got = await s.run(q.sql);
        const ms = Math.round(performance.now() - t0);
        const rows = normRows(got);
        results.push({ id: q.id, group: q.group, ms, bytes: q.bytes, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' });
      } catch (e) {
        results.push({ id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: e.code === 'ETIMEOUT' ? 'timeout' : 'error', error: e.message.split('\n')[0] });
        // A stopped engine starts again here, not in the next query's time.
        await s.run('SELECT 1');
      }
    }
  } finally { await s.close(); }
} else if (engineName === 'polars') {
  const work = mkdtempSync(join(tmpdir(), 'sqlbi-polars-'));
  try {
    const jobsFile = join(work, 'jobs.json');
    const outFile = join(work, 'out.json');
    writeFileSync(jobsFile, JSON.stringify({ tables: tablePaths, iceberg: icebergTables, queries: compiled.map(q => ({ id: q.id, group: q.group, sql: q.sql, bytes: q.bytes })) }));
    const py = `
import datetime, json, os, sys, time
import polars as pl
jobs = json.load(open(sys.argv[1], encoding="utf-8"))
ctx = pl.SQLContext()
if jobs["iceberg"]:
    sys.path.insert(0, sys.argv[3])
    from onelake import catalog
    cat, storage = catalog(), {"bearer_token": os.environ["ONELAKE_TOKEN"]}
    scans = {name: pl.scan_iceberg(t, catalog=cat, storage_options=storage) for name, t in jobs["iceberg"].items()}
else:
    scans = {name: pl.scan_parquet(os.path.join(p, "*.parquet") if os.path.isdir(p) else p) for name, p in jobs["tables"].items()}
for name, lf in scans.items():
    schema = lf.collect_schema()
    casts = [pl.col(c).cast(pl.Datetime("us")) for c, dt in schema.items() if dt == pl.Date]
    if casts:
        lf = lf.with_columns(casts)
    ctx.register(name, lf)
def conv(v):
    if v is None: return None
    if isinstance(v, datetime.datetime): return v.strftime("%Y-%m-%d") if v.time() == datetime.time() else v.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(v, datetime.date): return v.isoformat()
    if isinstance(v, float) and (v != v or v in (float("inf"), float("-inf"))): return str(v)
    return float(v) if type(v).__name__ == "Decimal" else v
out = []
for q in jobs["queries"]:
    t0 = time.perf_counter()
    try:
        df = ctx.execute(q["sql"], eager=True)
        ms = round((time.perf_counter() - t0) * 1000)
        rows = [[conv(v) for v in r] for r in df.rows()]
        out.append({"id": q["id"], "group": q["group"], "ms": ms, "bytes": q["bytes"], "rows": rows})
    except Exception as e:
        out.append({"id": q["id"], "group": q["group"], "ms": None, "bytes": q["bytes"], "error": str(e).splitlines()[0][:300]})
json.dump(out, open(sys.argv[2], "w", encoding="utf-8"))
`;
    const r = spawnSync(process.env.PY || 'python', ['-c', py, jobsFile, outFile, fileURLToPath(new URL('.', import.meta.url))], { stdio: 'inherit', timeout: timeoutSec * 1000 * compiled.length });
    if (r.status !== 0) throw new Error(`Polars worker exited with ${r.status}`);
    const raw = JSON.parse(readFileSync(outFile, 'utf8'));
    const qById = new Map(compiled.map(q => [q.id, q]));
    results = raw.map(x => {
      if (x.error) return { id: x.id, group: x.group, ms: null, bytes: x.bytes, outcome: 'error', error: x.error };
      const q = qById.get(x.id), rows = normRows(x.rows);
      return { id: x.id, group: x.group, ms: x.ms, bytes: x.bytes, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' };
    });
  } finally { rmSync(work, { recursive: true, force: true }); }
} else if (engineName === 'sparksql') {
  const { spawn } = await import('node:child_process');
  const { createInterface } = await import('node:readline');
  const workerPy = resolve(new URL('../../engines/dax-sql-sparksql/worker.py', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const work = mkdtempSync(join(tmpdir(), 'sqlbi-sparksql-'));
  try {
    const modelsFile = join(work, 'models.json');
    writeFileSync(modelsFile, JSON.stringify({ '': icebergTables ? Object.fromEntries(Object.entries(icebergTables).map(([t, name]) => [t, `table:${name}`])) : tablePaths }));
    const env = icebergTables ? {
      ...process.env,
      AZURE_STORAGE_TOKEN: token,
      SAIL_CATALOG__LIST: `[{type="onelake", name="onelake", url="${warehouse}", api="iceberg", bearer_token="${token}", table_cache_type="session", table_cache_ttl_secs=3600, database_cache_type="session", database_cache_ttl_secs=3600}]`,
      RUST_LOG: 'warn,sail_iceberg::lake_source=error',
    } : process.env;
    const spawnWorker = () => {
      const p = spawn(process.env.PY || 'python', [workerPy, modelsFile], { stdio: ['pipe', 'pipe', 'inherit'], env });
      const waiting = [];
      createInterface({ input: p.stdout }).on('line', l => {
        const fn = waiting.shift();
        if (!fn) return;
        try { fn(JSON.parse(l)); } catch { fn({ error: `malformed worker output: ${l.slice(0, 120)}` }); }
      });
      p.on('exit', (code, sig) => { while (waiting.length) waiting.shift()({ crashed: true, error: `Sail worker exited (${sig ?? code})` }); });
      const ask = (msg, ms) => new Promise(done => {
        const t = setTimeout(() => done({ timeout: true }), ms);
        waiting.push(v => { clearTimeout(t); done(v); });
        if (msg) p.stdin.write(JSON.stringify(msg) + '\n');
      });
      return { p, ask };
    };
    let w = spawnWorker();
    const ready = await w.ask(null, 120000);
    if (!ready.ready) throw new Error(ready.error ?? 'Sail worker failed to start');
    for (const name of TABLES) await w.ask({ sql: `SELECT COUNT(*) FROM \`${name}\`` }, 120000);
    for (const q of compiled) {
      const got = await w.ask({ sql: q.sql }, timeoutSec * 1000);
      if (got.timeout || got.crashed) {
        results.push({ id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: got.timeout ? 'timeout' : 'error', error: got.timeout ? `timeout: past ${timeoutSec} s` : got.error });
        try { w.p.kill(); } catch {}
        w = spawnWorker();
        await w.ask(null, 120000);
        continue;
      }
      if (got.error) {
        results.push({ id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: 'error', error: got.error });
        continue;
      }
      const rows = normRows(got.rows);
      results.push({ id: q.id, group: q.group, ms: got.ms, bytes: q.bytes, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' });
    }
    try { w.p.stdin.end(); } catch {}
  } finally { rmSync(work, { recursive: true, force: true }); }
} else if (engineName === 'tsql' || engineName === 'hand-tsql') {
  const requireTsql = createRequire(new URL('../../engines/dax-sql-tsql/package.json', import.meta.url));
  const { Connection, Request } = requireTsql('tedious');
  const HOST = process.env.TSQL_HOST, DB = process.env.TSQL_DB, token = process.env.TSQL_TOKEN;
  if (!HOST || !DB || !token) throw new Error('TSQL_HOST, TSQL_DB, and TSQL_TOKEN are required for --engine tsql');
  const connect = () => new Promise((ok, fail) => {
    const conn = new Connection({
      server: HOST,
      authentication: { type: 'azure-active-directory-access-token', options: { token } },
      options: { database: DB, port: 1433, encrypt: true, connectTimeout: 30000, requestTimeout: timeoutSec * 1000, abortTransactionOnError: null },
    });
    conn.on('connect', e => (e ? fail(e) : ok(conn)));
    conn.connect();
  });
  let conn = await connect();
  const runSql = async sql => {
    if (conn.state !== conn.STATE.LOGGED_IN) { try { conn.close(); } catch {} conn = await connect(); }
    return new Promise((ok, fail) => {
      let cols = [];
      const rows = [];
      const req = new Request(sql, e => (e ? fail(e) : ok({ cols, rows })));
      req.on('columnMetadata', c => { cols = c.map(x => x.type.name); });
      req.on('row', r => rows.push(r.map((c, i) => {
        const v = c.value;
        if (v === null || v === undefined) return null;
        if (typeof v === 'string' && /Int|Decimal|Numeric|Money/i.test(cols[i])) return Number(v);
        if (v instanceof Date) return v.toISOString().slice(0, 10);
        return v;
      })));
      conn.execSqlBatch(req);
    });
  };
  for (const q of compiled) {
    const t0 = performance.now();
    try {
      const r = await runSql(q.sql);
      const ms = Math.round(performance.now() - t0);
      const rows = normRows(r.rows);
      results.push({ id: q.id, group: q.group, ms, bytes: q.bytes, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' });
    } catch (e) {
      const msg = (e.message || (e.errors ?? []).map(x => x.message).join('; ') || String(e)).split('\n')[0];
      results.push({ id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: /timeout/i.test(msg) ? 'timeout' : 'error', error: msg });
    }
  }
  try { conn.close(); } catch {}
} else {
  throw new Error(`Unsupported engine: ${engineName}`);
}

if (answersFile && existsSync(answersFile)) {
  const duck = new Map(JSON.parse(readFileSync(answersFile, 'utf8')).map(x => [x.id, x]));
  const qById = new Map(compiled.map(q => [q.id, q]));
  for (const r of results) {
    const d = duck.get(r.id), q = qById.get(r.id);
    if (!d || r.outcome !== 'same') { delete r._rows; continue; }
    if (Array.isArray(d.data) && Array.isArray(r._rows)) {
      if (!sameRows(r._rows, d.data, q.ordered)) {
        r.outcome = 'differs';
        r.detail = explainRows(r._rows, d.data, q.columns, q.ordered).replaceAll('Power BI', 'DuckDB');
      }
    } else if (r.hash !== d.hash) {
      r.outcome = 'differs';
      r.detail = `${r.rows} rows, DuckDB ${d.rows}`;
    }
    delete r._rows;
  }
} else {
  for (const r of results) delete r._rows;
}

const timed = results.filter(r => typeof r.ms === 'number').map(r => r.ms).sort((a, b) => a - b);
const pct = p => (timed.length ? timed[Math.min(timed.length - 1, Math.floor(timed.length * p))] : null);
const totalMs = timed.reduce((s, v) => s + v, 0);
const maxBytes = Math.max(...results.map(r => r.bytes ?? 0));
const same = results.filter(r => r.outcome === 'same').length;
const summary = [
  `### SQLBI Contoso V2 — ${engineName}: ${same}/${results.length} matched (${(totalMs / 1000).toFixed(1)} s total · p50 ${pct(0.5)} ms · p90 ${pct(0.9)} ms · p99 ${pct(0.99)} ms · max SQL ${(maxBytes / 1000).toFixed(1)} KB)${factsMs == null ? '' : ` · facts known, checked once in ${factsMs} ms`}`,
  '',
  '| query | group | rows | ms | KB | outcome |',
  '|---|---|---:|---:|---:|---|',
  ...results.map(r => `| ${r.id} | ${r.group} | ${r.rows ?? ''} | ${r.ms ?? ''} | ${(r.bytes / 1000).toFixed(1)} | ${r.outcome}${r.error ? `: ${r.error.slice(0, 80)}` : r.detail ? `: ${r.detail}` : ''} |`),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n\n`);
if (reportFile) writeFileSync(reportFile, JSON.stringify(results, null, 1));

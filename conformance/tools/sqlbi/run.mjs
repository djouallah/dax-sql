// Runs the 25 canonical SQLBI DAX Patterns queries over SQLBI's Contoso V2 Parquet dataset
// (https://github.com/sql-bi/Contoso-Data-Generator-V2-Data, MIT License) on DuckDB, Polars,
// or DataFusion.
//
//   node conformance/tools/sqlbi/run.mjs --engine duckdb|polars|datafusion --parquet-dir <dir>
//     [--answers <duckdb.json>] [--report <out.json>] [--timeout 120]
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createCompiler } from '../../../src/index.js';
import { tmslToModel } from '../../../formats/tmsl.js';
import { digestRows, explainRows, ordered, sameRows } from '../rows.mjs';
import { QUERIES } from './queries.mjs';
import { HAND_DUCKDB } from './hand-duckdb.mjs';
import { handTsql } from './hand-tsql.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i < 0 ? d : args.splice(i, 2)[1]; };
const engineName = opt('--engine', 'duckdb');
const parquetDir = opt('--parquet-dir', null);
const extPath = opt('--ext', null);
const answersFile = opt('--answers', null);
const reportFile = opt('--report', null);
const timeoutSec = Number(opt('--timeout', 120));
if (!parquetDir && engineName !== 'tsql' && engineName !== 'hand-tsql') {
  throw new Error('usage: run.mjs --engine duckdb|duckdb-ext|hand-duckdb|polars|datafusion|tsql|hand-tsql --parquet-dir <dir> [--ext file] [--answers file] [--report file]');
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

const bim = JSON.parse(readFileSync(new URL('./model.bim', import.meta.url), 'utf8'));
const model = tmslToModel(bim);
const isTsql = engineName === 'tsql' || engineName === 'hand-tsql';
const dialect = (engineName === 'duckdb' || engineName === 'duckdb-ext' || engineName === 'hand-duckdb')
  ? 'duckdb' : engineName === 'polars' ? 'polars' : isTsql ? 'tsql' : 'datafusion';
const planOpts = dialect === 'duckdb' ? { correlated: true } : { unnest: true };
const tsqlModel = opt('--tsql-model', 'sqlbi_10m');
const tsqlTable = name => `"daxconf"."${tsqlModel}_${name.toLowerCase()}"`;
const tableSource = dialect === 'tsql' ? (t => tsqlTable(t.source?.entity ?? t.name)) : undefined;
const compiler = createCompiler(model, { dialect, ...(tableSource ? { tableSource } : {}) });
const handTsqlMap = engineName === 'hand-tsql' ? handTsql(tsqlTable) : null;

const compiled = QUERIES.map(q => {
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
  if (engineName === 'duckdb-ext') {
    return { ...q, sql: null, columns: [], ordered: ordered(q.dax), bytes: 0 };
  }
  const { sql, columns } = compiler.planSql(q.dax, planOpts);
  return { ...q, sql, columns: columns.map(c => c.name), ordered: ordered(q.dax), bytes: sql.length };
});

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

let results = [];

if (engineName === 'duckdb' || engineName === 'hand-duckdb') {
  const require = createRequire(new URL('../../../package.json', import.meta.url));
  const { DuckDBInstance } = require('@duckdb/node-api');
  const db = await DuckDBInstance.create(':memory:');
  const con = await db.connect();
  for (const [t, p] of Object.entries(tablePaths)) {
    const spec = statSync(p).isDirectory() ? `${p.replace(/\\/g, '/')}/*.parquet` : p.replace(/\\/g, '/');
    await con.run(`CREATE VIEW "${t}" AS SELECT * FROM read_parquet('${spec}')`);
  }
  // Warm OS page cache across all Parquet files before timing.
  for (const t of Object.keys(tablePaths)) await con.runAndReadAll(`SELECT COUNT(*) FROM "${t}"`);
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
} else if (engineName === 'duckdb-ext') {
  if (!extPath || !existsSync(extPath)) throw new Error('--ext <path/to/dax_sql.duckdb_extension> is required for --engine duckdb-ext');
  const work = mkdtempSync(join(tmpdir(), 'sqlbi-duckext-'));
  try {
    const jobsFile = join(work, 'jobs.json');
    const outFile = join(work, 'out.json');
    const bimPath = resolve(new URL('./model.bim', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
    writeFileSync(jobsFile, JSON.stringify({
      ext: resolve(extPath),
      bim: bimPath,
      timeout: timeoutSec,
      tables: tablePaths,
      queries: compiled.map(q => ({ id: q.id, group: q.group, dax: q.dax })),
    }));
    const py = `
import datetime, decimal, json, math, os, sys, threading, time
import duckdb
jobs = json.load(open(sys.argv[1], encoding="utf-8"))
def sql_str(s): return "'" + s.replace("'", "''") + "'"
con = duckdb.connect(":memory:", config={"allow_unsigned_extensions": "true"})
con.execute(f"LOAD {sql_str(jobs['ext'])}")
for name, p in jobs["tables"].items():
    spec = (p.replace("\\\\", "/") + "/*.parquet") if os.path.isdir(p) else p.replace("\\\\", "/")
    con.execute(f'CREATE VIEW "{name}" AS SELECT * FROM read_parquet({sql_str(spec)})')
con.execute(f"CREATE SEMANTIC VIEW sqlbi FROM {sql_str(jobs['bim'])}")
for name in jobs["tables"]:
    con.execute(f'SELECT COUNT(*) FROM "{name}"').fetchall()
def conv(v):
    if v is None: return None
    if isinstance(v, bool): return v
    if isinstance(v, decimal.Decimal): v = float(v)
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)): return str(v)
    if isinstance(v, datetime.datetime):
        return v.strftime("%Y-%m-%d") if v.time() == datetime.time() else v.strftime("%Y-%m-%d %H:%M:%S")
    if isinstance(v, datetime.date): return v.isoformat()
    return v
out = []
for q in jobs["queries"]:
    timed_out = threading.Event()
    timer = threading.Timer(jobs["timeout"], lambda: (timed_out.set(), con.interrupt()))
    timer.start()
    t0 = time.perf_counter()
    try:
        rows = [[conv(v) for v in r] for r in con.execute(f"SELECT * FROM dax_query('sqlbi', {sql_str(q['dax'])})").fetchall()]
        ms = round((time.perf_counter() - t0) * 1000)
        out.append({"id": q["id"], "group": q["group"], "ms": ms, "rows": rows})
    except Exception as e:
        msg = str(e).splitlines()[0][:300]
        out.append({"id": q["id"], "group": q["group"], "ms": None, "timeout": timed_out.is_set() or "interrupt" in msg.lower(), "error": msg})
    finally:
        timer.cancel()
json.dump(out, open(sys.argv[2], "w", encoding="utf-8"))
`;
    const r = spawnSync(process.env.PY || 'python', ['-c', py, jobsFile, outFile], { stdio: 'inherit', timeout: timeoutSec * 1000 * compiled.length });
    if (r.status !== 0) throw new Error(`duckdb-ext worker exited with ${r.status}`);
    const raw = JSON.parse(readFileSync(outFile, 'utf8'));
    const qById = new Map(compiled.map(q => [q.id, q]));
    results = raw.map(x => {
      if (x.error) return { id: x.id, group: x.group, ms: null, bytes: 0, outcome: x.timeout ? 'timeout' : 'error', error: x.error };
      const q = qById.get(x.id), rows = normRows(x.rows);
      return { id: x.id, group: x.group, ms: x.ms, bytes: 0, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' };
    });
  } finally { rmSync(work, { recursive: true, force: true }); }
} else if (engineName === 'polars') {
  const work = mkdtempSync(join(tmpdir(), 'sqlbi-polars-'));
  try {
    const jobsFile = join(work, 'jobs.json');
    const outFile = join(work, 'out.json');
    writeFileSync(jobsFile, JSON.stringify({ tables: tablePaths, queries: compiled.map(q => ({ id: q.id, group: q.group, sql: q.sql, bytes: q.bytes })) }));
    const py = `
import datetime, json, os, sys, time
import polars as pl
jobs = json.load(open(sys.argv[1], encoding="utf-8"))
ctx = pl.SQLContext()
for name, p in jobs["tables"].items():
    spec = os.path.join(p, "*.parquet") if os.path.isdir(p) else p
    lf = pl.scan_parquet(spec)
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
    const r = spawnSync(process.env.PY || 'python', ['-c', py, jobsFile, outFile], { stdio: 'inherit', timeout: timeoutSec * 1000 * compiled.length });
    if (r.status !== 0) throw new Error(`Polars worker exited with ${r.status}`);
    const raw = JSON.parse(readFileSync(outFile, 'utf8'));
    const qById = new Map(compiled.map(q => [q.id, q]));
    results = raw.map(x => {
      if (x.error) return { id: x.id, group: x.group, ms: null, bytes: x.bytes, outcome: 'error', error: x.error };
      const q = qById.get(x.id), rows = normRows(x.rows);
      return { id: x.id, group: x.group, ms: x.ms, bytes: x.bytes, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' };
    });
  } finally { rmSync(work, { recursive: true, force: true }); }
} else if (engineName === 'datafusion') {
  const bin = resolve(new URL('../../engines/dax-sql-datafusion/rust/target/release/dax-sql-datafusion', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));
  const work = mkdtempSync(join(tmpdir(), 'sqlbi-df-'));
  try {
    const jobsFile = join(work, 'jobs.json');
    writeFileSync(jobsFile, JSON.stringify({
      models: { sqlbi: tablePaths },
      queries: compiled.map(q => ({ id: q.id, model: 'sqlbi', sql: q.sql })),
    }));
    const r = spawnSync(bin, [jobsFile], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, DATAFUSION_TIMEOUT: String(timeoutSec) } });
    const byId = new Map();
    for (const line of (r.stdout || '').split(/\r?\n/)) {
      if (!line.trim()) continue;
      try { const a = JSON.parse(line); byId.set(a.id, a); } catch {}
    }
    results = compiled.map(q => {
      const a = byId.get(q.id);
      if (!a) return { id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: 'error', error: 'no answer from datafusion runner' };
      if (a.error) return { id: q.id, group: q.group, ms: null, bytes: q.bytes, outcome: /timeout/i.test(a.error) ? 'timeout' : 'error', error: a.error };
      const rows = normRows(a.rows);
      return { id: q.id, group: q.group, ms: a.ms, bytes: q.bytes, rows: rows.length, hash: digestRows(rows, q.ordered), _rows: rows, outcome: 'same' };
    });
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
  `### SQLBI Contoso V2 — ${engineName}: ${same}/${results.length} matched (${(totalMs / 1000).toFixed(1)} s total · p50 ${pct(0.5)} ms · p90 ${pct(0.9)} ms · p99 ${pct(0.99)} ms · max SQL ${(maxBytes / 1000).toFixed(1)} KB)`,
  '',
  '| query | group | rows | ms | KB | outcome |',
  '|---|---|---:|---:|---:|---|',
  ...results.map(r => `| ${r.id} | ${r.group} | ${r.rows ?? ''} | ${r.ms ?? ''} | ${(r.bytes / 1000).toFixed(1)} | ${r.outcome}${r.error ? `: ${r.error.slice(0, 80)}` : r.detail ? `: ${r.detail}` : ''} |`),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n\n`);
if (reportFile) writeFileSync(reportFile, JSON.stringify(results, null, 1));

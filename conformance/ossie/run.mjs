// OSSIE_SQL_2026 expression conformance runner (separate from Power BI DAX conformance).
// Compiles the Ossie model files via formats/ossie.js and executes every
// case against DuckDB, Polars, Spark SQL (LakeSail Sail), or T-SQL (Fabric), comparing each
// result row-for-row against native DuckDB reference SQL implementing expression_language.md.
//
//   node conformance/ossie/run.mjs [--dialect duckdb|polars|sparksql|tsql] [--plan unnest|optimized|all] [--report-plan plan] [--grep regex] [--report file]
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execSync, spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { DuckDBInstance } from '@duckdb/node-api';
import { createCompiler } from '../../src/index.js';
import { ossieToTmsl } from '../../formats/ossie.js';
import { tmslToModel } from '../../formats/tmsl.js';
import { value as duckValue } from '../engines/dax-sql/db.mjs';
import { MODEL, DATA_DIR, CASES } from './cases.mjs';

const args = process.argv.slice(2);
const flag = (k, dflt) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : dflt; };
const engine = flag('--engine', flag('--dialect', 'duckdb'));
const dialect = engine === 'iceblood' ? 'duckdb' : engine;
const planArg = flag('--plan', dialect === 'duckdb' ? 'all' : 'unnest');
const reportPlan = flag('--report-plan', null);
const grepRe = flag('--grep', null) ? new RegExp(flag('--grep', null)) : null;
const reportPath = flag('--report', null);

const PLANS = planArg === 'all' ? ['unnest', 'optimized'] : [planArg];
const PLAN_OPTS = { unnest: { unnest: true }, optimized: { optimize: true } };
for (const p of PLANS) if (!(p in PLAN_OPTS)) throw new Error(`unknown --plan ${p}`);

// 1. Read Ossie model (must skip 0 fields and 0 metrics).
const skipped = [];
const bim = ossieToTmsl(MODEL, { onSkip: s => skipped.push(s) });
if (skipped.length) {
  console.error('OSSIE_SQL_2026 conformance: skipped model elements:', skipped);
  process.exit(1);
}
const model = tmslToModel(bim);
const cases = CASES.filter(c => !grepRe || grepRe.test(c.id));
if (!cases.length) { console.error('no Ossie conformance cases selected'); process.exit(1); }

// 2. Load data/items.csv into DuckDB (also produces the reference answers).
const csvPath = join(DATA_DIR, 'items.csv');
const DUCK_COLS = `{
  'id': 'BIGINT', 'grp': 'VARCHAR', 's': 'VARCHAR', 'x': 'DOUBLE', 'y': 'DOUBLE',
  'n': 'BIGINT', 'd': 'DATE', 'ts': 'TIMESTAMP', 'dstr': 'VARCHAR', 'tstr': 'VARCHAR'
}`;
const duckDb = await DuckDBInstance.create(':memory:');
const duckCon = await duckDb.connect();
await duckCon.run(`CREATE TABLE "items" AS SELECT * FROM read_csv('${csvPath.replace(/\\/g, '/').replace(/'/g, "''")}', header = true, columns = ${DUCK_COLS}, nullstr = '', allow_quoted_nulls = false, quote = '"', escape = '"')`);

const normDuck = rows => rows.map(r => r.map(v => {
  if (v == null) return null;
  if (typeof v === 'object' && 'days' in v) return new Date(v.days * 86400000).toISOString().slice(0, 10);
  if (typeof v === 'object' && 'micros' in v) {
    const iso = new Date(Number(v.micros) / 1000).toISOString();
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ');
  }
  return duckValue(v);
}));

const expected = new Map();
for (const c of cases) {
  expected.set(c.id, normDuck((await duckCon.runAndReadAll(c.referenceSql)).getRowsJS()));
}

// Cell equality matching conformance/CONTRACT.md (relative 1e-9 for numbers; exact otherwise).
function cellEqual(a, b) {
  if (a === b) return true;
  if (typeof a === 'number' && typeof b === 'number') {
    if (Object.is(a, b) || (a === 0 && b === 0)) return true;
    const scale = Math.max(Math.abs(a), Math.abs(b));
    return Math.abs(a - b) <= (scale < 1e-12 ? 1e-12 : 1e-9 * scale);
  }
  return false;
}
function diffRows(got, want) {
  if (got.length !== want.length) return `expected ${want.length} rows, got ${got.length}`;
  for (let r = 0; r < want.length; r++) {
    if (got[r].length !== want[r].length) return `row ${r}: expected ${want[r].length} cols, got ${got[r].length}`;
    for (let k = 0; k < want[r].length; k++) {
      if (!cellEqual(got[r][k], want[r][k])) {
        return `row ${r} col ${k}: expected ${JSON.stringify(want[r][k])}, got ${JSON.stringify(got[r][k])}`;
      }
    }
  }
  return null;
}

// 3. Engine runners.
async function makeRunner() {
  if (engine === 'iceblood') {
    const { open } = await import('../engines/dax-sql-iceblood/adapter.mjs');
    const session = await open(duckCon);
    return { run: async sql => normDuck(await session.run(sql)), close: session.close };
  }
  if (dialect === 'duckdb') {
    return {
      tableSource: null,
      run: async sql => normDuck((await duckCon.runAndReadAll(sql)).getRowsJS()),
      close: async () => {},
    };
  }
  if (dialect === 'polars') {
    const PY = process.env.PY || 'python';
    const py = `
import datetime, decimal, json, math, sys, polars as pl
path = sys.argv[1]
schema = {"id": pl.Int64, "grp": pl.String, "s": pl.String, "x": pl.Float64, "y": pl.Float64,
          "n": pl.Int64, "d": pl.Datetime, "ts": pl.Datetime, "dstr": pl.String, "tstr": pl.String}
ctx = pl.SQLContext()
ctx.register("items", pl.read_csv(path, schema_overrides=schema, infer_schema_length=10000))
def value(v):
    if isinstance(v, datetime.datetime):
        return v.date().isoformat() if v.time() == datetime.time() else v.replace(microsecond=0).isoformat(sep=" ")
    if isinstance(v, datetime.date): return v.isoformat()
    if isinstance(v, decimal.Decimal): return float(v)
    if isinstance(v, float) and (math.isnan(v) or math.isinf(v)): return "NaN" if math.isnan(v) else "Infinity" if v > 0 else "-Infinity"
    return v
print(json.dumps({"ready": True}), flush=True)
for line in sys.stdin:
    q = json.loads(line)
    try: out = {"rows": [[value(v) for v in r] for r in ctx.execute(q["sql"], eager=True).rows()]}
    except BaseException as e: out = {"error": f"{type(e).__name__}: " + (str(e).splitlines()[0][:300] if str(e) else "")}
    print(json.dumps(out, default=str), flush=True)
`;
    const TIMEOUT_MS = Number(process.env.POLARS_TIMEOUT_MS || 30000);
    const spawnPolars = () => {
      const p = spawn(PY, ['-c', py, csvPath], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PYTHONUTF8: '1' } });
      const waiting = [];
      createInterface({ input: p.stdout }).on('line', l => waiting.shift()?.(JSON.parse(l)));
      p.on('exit', () => { while (waiting.length) waiting.shift()({ error: 'Polars worker ended' }); });
      const ask = (msg, ms = TIMEOUT_MS) => new Promise(done => {
        const t = setTimeout(() => done({ timeout: true }), ms);
        waiting.push(v => { clearTimeout(t); done(v); });
        if (msg) p.stdin.write(JSON.stringify(msg) + '\n');
      });
      return { p, ask };
    };
    let w = spawnPolars();
    const ready = await w.ask(null, 60000);
    if (!ready.ready) throw new Error('Polars worker failed to start');
    return {
      tableSource: null,
      run: async sql => {
        const r = await w.ask({ sql }, TIMEOUT_MS);
        if (r.timeout) {
          try { w.p.kill(); } catch {}
          w = spawnPolars();
          await w.ask(null, 60000);
          throw new Error(`timeout: past ${TIMEOUT_MS / 1000} s`);
        }
        if (r.error) throw new Error(r.error);
        return r.rows;
      },
      close: async () => { try { w.p.stdin.end(); } catch {} },
    };
  }
  if (dialect === 'sparksql') {
    const PY = process.env.PY || 'python';
    const work = mkdtempSync(join(tmpdir(), 'ossie-sparksql-'));
    const pq = join(work, 'items.parquet').replace(/\\/g, '/');
    await duckCon.run(`COPY (SELECT id, grp, s, x, y, n, CAST(d AS TIMESTAMP) AS d, ts, dstr, tstr FROM "items") TO '${pq}' (FORMAT parquet)`);
    const modelsFile = join(work, 'models.json');
    writeFileSync(modelsFile, JSON.stringify({ ossie: { items: pq } }));
    const worker = fileURLToPath(new URL('../engines/dax-sql-sparksql/worker.py', import.meta.url));
    const p = spawn(PY, [worker, modelsFile], { stdio: ['pipe', 'pipe', 'inherit'], env: { ...process.env, PYTHONUTF8: '1', SPARKSQL_PARTITIONS: '1' } });
    const waiting = [];
    createInterface({ input: p.stdout }).on('line', l => waiting.shift()?.(JSON.parse(l)));
    p.on('exit', () => { while (waiting.length) waiting.shift()({ error: 'Spark SQL worker ended' }); });
    const ask = msg => new Promise(done => { waiting.push(done); if (msg) p.stdin.write(JSON.stringify(msg) + '\n'); });
    const ready = await ask(null);
    if (!ready.ready) throw new Error('Spark SQL worker failed to start');
    return {
      tableSource: () => '`ossie__items`',
      run: async sql => { const r = await ask({ sql }); if (r.error) throw new Error(r.error); return r.rows; },
      close: async () => { try { p.stdin.end(); } catch {} rmSync(work, { recursive: true, force: true }); },
    };
  }
  if (dialect === 'tsql') {
    const HOST = process.env.TSQL_HOST, DB = process.env.TSQL_DB;
    if (!HOST || !DB) throw new Error('TSQL_HOST and TSQL_DB are required for --dialect tsql');
    const token = process.env.TSQL_TOKEN || execSync('az account get-access-token --resource https://database.windows.net --query accessToken -o tsv', { encoding: 'utf8' }).trim();
    const reqTsql = createRequire(fileURLToPath(new URL('../engines/dax-sql-tsql/package.json', import.meta.url)));
    const { Connection, Request } = reqTsql('tedious');
    const SESSIONS = Math.max(1, Number(process.env.TSQL_SESSIONS || 8));
    const connectOne = async () => {
      const conn = new Connection({
        server: HOST,
        authentication: { type: 'azure-active-directory-access-token', options: { token } },
        options: { database: DB, port: 1433, encrypt: true, connectTimeout: 30000, requestTimeout: 30000, abortTransactionOnError: null },
      });
      await new Promise((ok, fail) => { conn.on('connect', e => (e ? fail(e) : ok())); conn.connect(); });
      return conn;
    };
    const rawRows = (await duckCon.runAndReadAll('SELECT id, grp, s, x, y, n, CAST(d AS VARCHAR), CAST(ts AS VARCHAR), dstr, tstr FROM "items" ORDER BY id')).getRowsJS();
    const sq = v => `'${String(v).replace(/'/g, "''")}'`;
    const lit = (v, t) => (v == null ? `CAST(NULL AS ${t})` : t === 'VARCHAR(200)' ? `CAST(${sq(v)} AS VARCHAR(200))`
      : t === 'DATE' || t === 'DATETIME2(6)' ? `CAST(${sq(v)} AS ${t})` : `CAST(${v} AS ${t})`);
    const cols = [['id', 'BIGINT'], ['grp', 'VARCHAR(200)'], ['s', 'VARCHAR(200)'], ['x', 'FLOAT'], ['y', 'FLOAT'],
      ['n', 'BIGINT'], ['d', 'DATE'], ['ts', 'DATETIME2(6)'], ['dstr', 'VARCHAR(200)'], ['tstr', 'VARCHAR(200)']];
    const inlineItems = `(${rawRows.map(r => `SELECT ${cols.map(([c, t], i) => `${lit(r[i], t)} AS "${c}"`).join(', ')}`).join(' UNION ALL ')})`;
    const normTsql = (v, type) => {
      if (v === null || v === undefined) return null;
      if (typeof v === 'string' && /Int|Decimal|Numeric|Money/i.test(type)) return Number(v);
      if (v instanceof Date) {
        const iso = v.toISOString();
        return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ');
      }
      return v;
    };
    const conns = await Promise.all(Array.from({ length: SESSIONS }, connectOne));
    const idle = [...conns];
    const waiters = [];
    const acquire = () => (idle.length ? Promise.resolve(idle.pop()) : new Promise(ok => waiters.push(ok)));
    const release = c => (waiters.length ? waiters.shift()(c) : idle.push(c));
    return {
      concurrency: SESSIONS,
      tableSource: () => inlineItems,
      run: async sql => {
        let conn = await acquire();
        try {
          if (conn.state !== conn.STATE.LOGGED_IN) { try { conn.close(); } catch {} conn = await connectOne(); }
          return await new Promise((ok, fail) => {
            let types = [];
            const rows = [];
            const req = new Request(sql, e => (e ? fail(e) : ok(rows)));
            req.on('columnMetadata', m => { types = m.map(x => x.type.name); });
            req.on('row', r => rows.push(r.map((c, i) => normTsql(c.value, types[i]))));
            conn.execSqlBatch(req);
          });
        } finally {
          release(conn);
        }
      },
      close: async () => { for (const c of conns) try { c.close(); } catch {} },
    };
  }
  throw new Error(`unknown --dialect ${dialect}`);
}

const runner = await makeRunner();
const compiler = createCompiler(model, { dialect, ...(runner.tableSource ? { tableSource: runner.tableSource } : {}) });
const results = [];
try {
  const jobs = PLANS.flatMap(plan => cases.map(c => ({ plan, c })));
  const execOne = async ({ plan, c }) => {
    const t0 = performance.now();
    const dax = c.dax ?? compiler.sqlToDax(c.sql).dax;
    let outcome = 'match', kind = null, detail = '', bytes = null;
    try {
      const { sql } = compiler.planSql(dax, PLAN_OPTS[plan]);
      bytes = sql.length;
      const got = await runner.run(sql);
      const diff = diffRows(got, expected.get(c.id));
      if (diff) { outcome = 'notMatch'; kind = 'differs'; detail = diff; }
    } catch (e) {
      outcome = 'error';
      kind = 'error';
      detail = `${e.code ? `${e.code}: ` : ''}${String(e.message ?? e).split('\n')[0]}`;
    }
    return { id: c.id, group: c.group, plan, outcome, kind, detail, bytes, ms: Math.round(performance.now() - t0), ossieSql: c.ossieSql ?? null };
  };
  const workers = runner.concurrency ?? 1;
  if (workers > 1) {
    const out = new Array(jobs.length);
    let next = 0;
    await Promise.all(Array.from({ length: Math.min(workers, jobs.length) }, async () => {
      while (next < jobs.length) { const i = next++; out[i] = await execOne(jobs[i]); }
    }));
    results.push(...out);
  } else {
    for (const j of jobs) results.push(await execOne(j));
  }
} finally {
  await runner.close();
  duckCon.closeSync();
  duckDb.closeSync();
}

const pass = results.filter(r => r.outcome === 'match').length;
const fail = results.length - pass;
const failedRows = results.filter(r => r.outcome !== 'match');
const summary = [
  `### OSSIE_SQL_2026 conformance (${engine}, plans: ${PLANS.join(', ')}): ${pass} of ${results.length} match`, '',
  ...(failedRows.length
    ? ['| case | plan | outcome | ms | detail |', '|---|---|---|---|---|',
      ...failedRows.slice(0, 60).map(r => `| ${r.id} | ${r.plan} | ${r.outcome} | ${r.ms} | ${r.detail.replaceAll('|', '\\|')} |`), '']
    : [`All ${cases.length} OSSIE_SQL_2026 cases passed across ${PLANS.join(', ')}.`, '']),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
if (reportPath) {
  const chosenPlan = reportPlan ?? PLANS[0];
  const repRows = results.filter(r => r.plan === chosenPlan);
  const repPass = repRows.filter(r => r.outcome === 'match').length;
  let maxSqlBytes = null, maxSqlId = null;
  for (const r of repRows) {
    if (typeof r.bytes === 'number' && (maxSqlBytes == null || r.bytes > maxSqlBytes)) {
      maxSqlBytes = r.bytes;
      maxSqlId = r.id;
    }
  }
  writeFileSync(reportPath, JSON.stringify({
    dialect, engine,
    plan: chosenPlan,
    plans: PLANS,
    allPlansMatch: fail === 0,
    total: { match: repPass, notMatch: repRows.length - repPass },
    maxSqlBytes,
    maxSqlId,
    queries: repRows,
  }, null, 2));
}
process.exit(fail ? 1 : 0);

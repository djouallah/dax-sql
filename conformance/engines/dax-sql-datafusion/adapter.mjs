// dax-sql on Apache DataFusion: each query compiled with the `datafusion` dialect through the
// query plan unnested (planSql { unnest: true }: its SQL written from the plan as Substrait,
// read back) and run by DataFusion, a pinned main commit (the Rust runner, rust/), over the suite's data written
// to Parquet by DuckDB (db.mjs), so both hold the same values of the same types.
//
//   cargo build --release --manifest-path engines/dax-sql-datafusion/rust/Cargo.toml
//   node runner/run.mjs --adapter "node engines/dax-sql-datafusion/adapter.mjs .."
//
// DATAFUSION_BIN: the runner (rust/target/release/dax-sql-datafusion by default). DATAFUSION_WORKERS: the
// runners side by side (the machine's cores by default), the queries dealt among them, as Polars'
// workers and T-SQL's sessions. DAXSQL_TIMES: each query's time (ms), its phases' and its logical
// optimizer's rules', to that file. The text columns that hold trailing spaces are found with the compiler's own
// statement (trailingSpacesCheck, on the DuckDB that writes the Parquet: the same values) and given
// to it (the trailingSpaces option), as a host does: read trimmed, as Power BI loads them.
// DAXSQL_TRIM=0: not.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { engine } from '../dax-sql/db.mjs';
// The caller, as the Oracle's app is to Power BI: a name, which no row of the suite's data holds.
const ORACLE_USER = 'oracle@dax-sql.invalid';
const ORACLE_OBJECT_ID = '00000000-0000-0000-0000-000000000000';

const e = await engine(process.argv[2]);
const request = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'dax-datafusion-'));
const ident = s => `"${String(s).replace(/"/g, '""')}"`;

const models = {}, jobs = [], answers = new Map(), several = new Map();
const dbs = new Map();
for (const q of request.queries) {
  try {
    const key = `${q.model}|${q.data}`;
    if (!dbs.has(key)) {
      const db = await e.database(q.model, q.data);
      const name = `m${dbs.size}`, dir = join(work, name), tables = {};
      mkdirSync(dir);
      for (const t of db.bim.model.tables) {
        const s = t.partitions?.[0]?.source;
        if (s?.type !== 'entity') continue;
        const cols = (await db.con.runAndReadAll(`DESCRIBE ${ident(s.entityName)}`)).getRowsJS().map(r => ({ name: r[0], type: String(r[1]) }));
        // DuckDB's integers as BIGINT, the plan's whole numbers.
        const sel = cols.map(c => (/^(INTEGER|SMALLINT|TINYINT|HUGEINT|UBIGINT|UINTEGER)$/.test(c.type) ? `CAST(${ident(c.name)} AS BIGINT) AS ${ident(c.name)}` : ident(c.name))).join(', ');
        const path = join(dir, `${s.entityName}.parquet`).replace(/\\/g, '/');
        await db.con.run(`COPY (SELECT ${sel} FROM ${ident(s.entityName)}) TO '${path}' (FORMAT parquet)`);
        tables[s.entityName] = path;
      }
      models[name] = tables;
      const check = process.env.DAXSQL_TRIM === '0' ? { columns: [] } : e.createCompiler(db.model).trailingSpacesCheck();
      const row = check.columns.length ? (await db.con.runAndReadAll(check.sql)).getRowsJS()[0] : [];
      const keys = new Set(check.columns.filter((c, i) => row[i] === true).map(c => c.key));
      dbs.set(key, { ...db, name, compilers: new Map(), padded: keys.size ? (c => keys.has(c.key)) : null });
    }
    const db = dbs.get(key);
    const roles = JSON.stringify(q.roles ?? null);
    if (!db.compilers.has(roles)) db.compilers.set(roles, e.createCompiler(db.model, { dialect: 'datafusion', columnNames: 'dax', user: ORACLE_USER, userObjectId: ORACLE_OBJECT_ID, tableSource: t => ident(t.source?.entity ?? t.name), ...(q.roles ? { roles: q.roles } : {}), ...(db.padded ? { trailingSpaces: db.padded } : {}) }));
    // Each EVALUATE of the query, in order: one is the answer itself, several its results (a job each).
    const all = db.compilers.get(roles).planSqlAll(q.dax, { unnest: true });
    all.forEach(({ sql, columns }, n) => jobs.push({ id: all.length === 1 ? q.id : `${q.id}#${n}`, model: db.name, sql, columns: columns.map(x => x.name), varCols: columns.map(x => x.type === 'variant') }));
    if (all.length > 1) several.set(q.id, all.length);
  } catch (err) {
    answers.set(q.id, { id: q.id, error: `${err.code ? `${err.code}: ` : ''}${err.message.split('\n')[0]}` });
  }
}
// A runner ends at a query past its time (exit code 3, that query answered as timed out), or
// DataFusion ends it (a crash: the query it was on, the first with no answer, answered so): the
// queries still without an answer are run again, by a new process. Each worker its own queries.
const BIN = process.env.DATAFUSION_BIN || join(dirname(fileURLToPath(import.meta.url)), 'rust', 'target', 'release', `dax-sql-datafusion${process.platform === 'win32' ? '.exe' : ''}`);
const WORKERS = Math.max(1, Number(process.env.DATAFUSION_WORKERS || availableParallelism()));
const byId = new Map(jobs.map(j => [j.id, j]));
const times = [];
// Each runner's partitions: the cores shared among the runners (DATAFUSION_PARTITIONS: that number).
// The suite's runners, one per core, at 1: with each at the cores' count, DataFusion's default, the
// physical optimizer took three quarters of the suite's time placing and checking repartitions on
// tables of a few rows (EnsureRequirements alone 757 s of 2,000; execution 215 s).
const PARTITIONS = process.env.DATAFUSION_PARTITIONS || String(Math.max(1, Math.floor(availableParallelism() / WORKERS)));
const runner = file => new Promise(resolve => {
  const child = spawn(BIN, [file], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DATAFUSION_PARTITIONS: PARTITIONS } });
  let stdout = '', stderr = '';
  child.stdout.setEncoding('utf8').on('data', d => { stdout += d; });
  child.stderr.setEncoding('utf8').on('data', d => { stderr += d; });
  child.on('error', err => resolve({ status: null, signal: null, stdout, stderr: `${stderr}${err.message}\n` }));
  child.on('close', (status, signal) => resolve({ status, signal, stdout, stderr }));
});
async function worker(mine, w) {
  const jobsFile = join(work, `jobs${w}.json`);
  let left = mine;
  while (left.length) {
    writeFileSync(jobsFile, JSON.stringify({ models, queries: left }));
    const run = await runner(jobsFile);
    if (run.status !== 0 && run.status !== 3) process.stderr.write(run.stderr ?? '');
    for (const line of (run.stdout ?? '').split('\n').filter(Boolean)) {
      const a = JSON.parse(line), job = byId.get(a.id);
      if (a.ms != null || a.phases) times.push({ id: a.id, ms: a.ms ?? null, bytes: job.sql.length, phases: a.phases, rules: a.rules, ...(a.error ? { error: a.error } : {}) });
      const rows = !a.error && job.varCols?.some(Boolean) ? a.rows.map(r => r.map((v, i) => { if (!job.varCols[i] || typeof v !== 'string') return v; try { return JSON.parse(v); } catch { return v; } })) : a.rows;
      answers.set(a.id, a.error ? { id: a.id, error: a.error } : { id: a.id, columns: job.columns, rows });
      if (/^timeout/.test(a.error ?? '')) process.stderr.write(`${a.id}: ${a.error}\n`);
    }
    if (run.status === 0) break;
    const at = left.find(j => !answers.has(j.id));
    if (!at) break;
    if (run.status !== 3) {
      const error = `crash: DataFusion ended (${run.signal ?? `exit code ${run.status}`}) on this query`;
      answers.set(at.id, { id: at.id, error });
      process.stderr.write(`${at.id}: ${error}\n`);
    }
    left = left.filter(j => !answers.has(j.id));
  }
}
const deal = Array.from({ length: Math.max(1, Math.min(WORKERS, jobs.length)) }, () => []);
jobs.forEach((j, i) => deal[i % deal.length].push(j));
await Promise.all(deal.map(worker));
// A query of several EVALUATEs: its results in order, or the first statement's error.
for (const [id, count] of several) {
  if (answers.has(id)) continue;
  const parts = Array.from({ length: count }, (_, n) => answers.get(`${id}#${n}`) ?? { error: 'no answer from DataFusion' });
  const failed = parts.find(x => x.error);
  answers.set(id, failed ? { id, error: failed.error } : { id, results: parts.map(x => ({ columns: x.columns, rows: x.rows })) });
}
for (const q of request.queries) process.stdout.write(`${JSON.stringify(answers.get(q.id) ?? { id: q.id, error: 'no answer from DataFusion' })}\n`);
if (process.env.DAXSQL_TIMES) writeFileSync(process.env.DAXSQL_TIMES, JSON.stringify(times.sort((a, b) => (b.ms ?? Infinity) - (a.ms ?? Infinity)), null, 1));

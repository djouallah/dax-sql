// dax-sql on Spark SQL (executed via LakeSail Sail: pysail + pyspark Spark Connect).
// Each query is compiled with the `sparksql` dialect through the unnested query plan
// (planSql { unnest: true }: SQL written from the Substrait round-trip) and run over each
// model's tables exported to Parquet by DuckDB (db.mjs), so both hold identical types & values.
//
//   PY=python node conformance/engines/dax-sql-sparksql/adapter.mjs . <request.json>
//
// SPARKSQL_WORKERS: parallel Sail workers (defaults to min(4, CPU cores)).
// SPARKSQL_TIMEOUT_MS: per-query timeout in ms (default 30000).
// SPARKSQL_PARTITIONS: spark.sql.shuffle.partitions for each worker (default 1 for conformance).
// DAXSQL_TIMES: write per-query timings (ms, bytes) to this JSON file.
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { engine } from '../dax-sql/db.mjs';
import { parseAnswer, stringifyAnswer } from '../../tools/answers.mjs';

const ORACLE_USER = 'oracle@dax-sql.invalid';
const ORACLE_OBJECT_ID = '00000000-0000-0000-0000-000000000000';

const here = dirname(fileURLToPath(import.meta.url));
const e = await engine(process.argv[2]);
const request = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const work = mkdtempSync(join(tmpdir(), 'dax-sparksql-'));
const duckIdent = s => `"${String(s).replace(/"/g, '""')}"`;
const sparkIdent = s => `\`${String(s).replace(/`/g, '``')}\``;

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
        const cols = (await db.con.runAndReadAll(`DESCRIBE ${duckIdent(s.entityName)}`)).getRowsJS().map(r => ({ name: r[0], type: String(r[1]) }));
        const sel = cols.map(c => (/^(INTEGER|SMALLINT|TINYINT|HUGEINT|UBIGINT|UINTEGER)$/.test(c.type) ? `CAST(${duckIdent(c.name)} AS BIGINT) AS ${duckIdent(c.name)}` : /^(DATE|TIMESTAMP_NS)/i.test(c.type) ? `CAST(${duckIdent(c.name)} AS TIMESTAMP) AS ${duckIdent(c.name)}` : duckIdent(c.name))).join(', ');
        const path = join(dir, `${s.entityName}.parquet`).replace(/\\/g, '/');
        await db.con.run(`COPY (SELECT ${sel} FROM ${duckIdent(s.entityName)}) TO '${path}' (FORMAT parquet)`);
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
    if (!db.compilers.has(roles)) {
      db.compilers.set(roles, e.createCompiler(db.model, {
        dialect: 'sparksql',
        columnNames: 'dax',
        user: ORACLE_USER,
        userObjectId: ORACLE_OBJECT_ID,
        tableSource: t => sparkIdent(`${db.name}__${t.source?.entity ?? t.name}`),
        ...(q.roles ? { roles: q.roles } : {}),
        ...(db.padded ? { trailingSpaces: db.padded } : {}),
      }));
    }
    const all = db.compilers.get(roles).planSqlAll(q.dax, { unnest: true });
    all.forEach(({ sql, columns }, n) => jobs.push({
      id: all.length === 1 ? q.id : `${q.id}#${n}`,
      sql,
      columns: columns.map(x => x.name),
      varCols: columns.map(x => x.type === 'variant'),
    }));
    if (all.length > 1) several.set(q.id, all.length);
  } catch (err) {
    answers.set(q.id, { id: q.id, error: `${err.code ? `${err.code}: ` : ''}${err.message.split('\n')[0]}` });
  }
}

const modelsFile = join(work, 'models.json');
writeFileSync(modelsFile, JSON.stringify(models));

const PY = process.env.PY || 'python';
const TIMEOUT_MS = Number(process.env.SPARKSQL_TIMEOUT_MS || 30000);
const WORKERS = Math.max(1, Number(process.env.SPARKSQL_WORKERS || Math.min(4, availableParallelism())));
const PARTITIONS = process.env.SPARKSQL_PARTITIONS || '1';
const times = [];

function spawnWorker() {
  const p = spawn(PY, [join(here, 'worker.py'), modelsFile], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, SPARKSQL_PARTITIONS: PARTITIONS },
  });
  const waiting = [];
  createInterface({ input: p.stdout }).on('line', l => {
    const fn = waiting.shift();
    if (!fn) return;
    try { fn(parseAnswer(l)); } catch { fn({ error: `malformed worker output: ${l.slice(0, 120)}` }); }
  });
  p.on('exit', (code, sig) => {
    while (waiting.length) waiting.shift()({ crashed: true, error: `crash: Sail worker ended (${sig ?? `exit code ${code}`})` });
  });
  const ask = (msg, ms) => new Promise(done => {
    const t = setTimeout(() => done({ timeout: true }), ms);
    waiting.push(v => { clearTimeout(t); done(v); });
    if (msg) {
      try { p.stdin.write(JSON.stringify(msg) + '\n'); } catch { clearTimeout(t); done({ crashed: true, error: 'crash: Sail worker stdin closed' }); }
    }
  });
  return { p, ask };
}

async function runWorker(mine) {
  let w = spawnWorker();
  let ready = await w.ask(null, 120000);
  if (!ready.ready) {
    for (const job of mine) answers.set(job.id, { id: job.id, error: ready.error ?? 'Sail worker failed to start' });
    w.p.kill();
    return;
  }
  for (const job of mine) {
    const got = await w.ask({ sql: job.sql }, TIMEOUT_MS);
    if (got.timeout || got.crashed) {
      const error = got.timeout ? `timeout: past ${TIMEOUT_MS / 1000} s` : got.error;
      answers.set(job.id, { id: job.id, error });
      times.push({ id: job.id, ms: null, bytes: job.sql.length, error });
      process.stderr.write(`${job.id}: ${error}\n`);
      try { w.p.kill(); } catch {}
      w = spawnWorker();
      ready = await w.ask(null, 120000);
      if (!ready.ready) {
        for (const rest of mine) if (!answers.has(rest.id)) answers.set(rest.id, { id: rest.id, error: 'Sail worker failed to restart' });
        break;
      }
      continue;
    }
    times.push({ id: job.id, ms: got.ms ?? null, bytes: job.sql.length, ...(got.error ? { error: got.error } : {}) });
    if (got.error) {
      answers.set(job.id, { id: job.id, error: got.error });
      continue;
    }
    const rows = job.varCols?.some(Boolean)
      ? got.rows.map(r => r.map((v, i) => { if (!job.varCols[i] || typeof v !== 'string') return v; try { return parseAnswer(v); } catch { return v; } }))
      : got.rows;
    answers.set(job.id, { id: job.id, columns: job.columns, rows });
  }
  try { w.p.stdin.end(); } catch {}
}

try {
  const deal = Array.from({ length: Math.max(1, Math.min(WORKERS, jobs.length)) }, () => []);
  jobs.forEach((j, i) => deal[i % deal.length].push(j));
  await Promise.all(deal.map(runWorker));

  for (const [id, count] of several) {
    if (answers.has(id)) continue;
    const parts = Array.from({ length: count }, (_, n) => answers.get(`${id}#${n}`) ?? { error: 'no answer from Spark SQL' });
    const failed = parts.find(x => x.error);
    answers.set(id, failed ? { id, error: failed.error } : { id, results: parts.map(x => ({ columns: x.columns, rows: x.rows })) });
  }
  for (const q of request.queries) {
    process.stdout.write(`${stringifyAnswer(answers.get(q.id) ?? { id: q.id, error: 'no answer from Spark SQL' })}\n`);
  }
  if (process.env.DAXSQL_TIMES) {
    writeFileSync(process.env.DAXSQL_TIMES, JSON.stringify(times.sort((a, b) => (b.ms ?? Infinity) - (a.ms ?? Infinity)), null, 1));
  }
} finally {
  rmSync(work, { recursive: true, force: true });
}

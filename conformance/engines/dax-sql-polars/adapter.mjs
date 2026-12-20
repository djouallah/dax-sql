// dax-sql's adapter for Polars: as engines/dax-sql/adapter.mjs, but each query is compiled with
// the `polars` dialect through the query plan unnested (planSql { unnest: true }, as the
// compiler gives Polars its SQL) and run on Polars' SQLContext over
// the model's CSVs (worker.py, one process for each model).
//
//   PY=<python with polars> node engines/dax-sql-polars/adapter.mjs <dax-sql checkout> <request.json>
//
// POLARS_PLAN=correlated: the plan correlated instead (planSql { correlated: true }: Polars
// unnests it itself, as DuckDB does), a measure beside it: a query that matches unnested and not
// correlated is a Polars bug.
// POLARS_TIMEOUT_MS: a query's time (30 s); past it the worker is stopped and another started.
// DAXSQL_TIMES: each query's time (ms), to that file. The text columns that hold trailing
// spaces are found with trailingSpacesCheck on Polars and given to the compiler (trailingSpaces);
// DAXSQL_TRIM=0: not.
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseAnswer, stringifyAnswer } from '../../tools/answers.mjs';
// The caller, as the Oracle's app is to Power BI: a name, which no row of the suite's data holds.
const ORACLE_USER = 'oracle@dax-sql.invalid';
const ORACLE_OBJECT_ID = '00000000-0000-0000-0000-000000000000';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(process.argv[2]);
const { createCompiler } = await import(pathToFileURL(join(root, 'src', 'index.js')));
const { tmslToModel } = await import(pathToFileURL(join(root, 'formats', 'tmsl.js')));
const PY = process.env.PY || 'python';
const TIMEOUT_MS = Number(process.env.POLARS_TIMEOUT_MS || 30000);
const PLAN = process.env.POLARS_PLAN === 'correlated' ? { correlated: true } : { unnest: true };

function worker(dir, name) {
  const p = spawn(PY, [join(here, 'worker.py'), dir, name], { stdio: ['pipe', 'pipe', 'inherit'] });
  const waiting = [];
  createInterface({ input: p.stdout }).on('line', l => waiting.shift()?.(parseAnswer(l)));
  p.on('exit', () => { while (waiting.length) waiting.shift()({ error: 'the Polars worker ended' }); });
  const ask = (msg, ms) => new Promise(done => {
    const t = setTimeout(() => done({ timeout: true }), ms);
    waiting.push(v => { clearTimeout(t); done(v); });
    if (msg) p.stdin.write(JSON.stringify(msg) + '\n');
  });
  return { p, ask };
}

const request = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const times = [];
const byModel = new Map();
for (const q of request.queries) {
  if (!byModel.has(q.model)) byModel.set(q.model, []);
  byModel.get(q.model).push(q);
}
const out = a => process.stdout.write(`${stringifyAnswer(a)}\n`);
const failed = (q, err) => out({ id: q.id, error: `${err.code ? `${err.code}: ` : ''}${String(err.message ?? err).split('\n')[0]}` });

for (const [modelPath, qs] of byModel) {
  const dir = dirname(modelPath), name = basename(dir);
  let bim;
  try { bim = JSON.parse(readFileSync(modelPath, 'utf8').replace(/^﻿/, '')); } catch (err) { qs.forEach(q => failed(q, err)); continue; }
  const model = tmslToModel(bim);
  const source = t => `"${name}__${t.source?.entity ?? t.name}"`;
  let w = worker(dir, name);
  const ready = await w.ask(null, 300000);
  if (!ready.ready) { qs.forEach(q => failed(q, new Error(`no Polars worker for ${name}`))); w.p.kill(); continue; }
  // The text columns that hold trailing spaces, found with the compiler's own statement on Polars
  // and given to it (the trailingSpaces option), as engines/dax-sql/adapter.mjs does: read
  // trimmed, as Power BI loads them.
  let padded = null;
  const check = createCompiler(model, { dialect: 'polars', tableSource: source }).trailingSpacesCheck();
  if (check.columns.length && process.env.DAXSQL_TRIM !== '0') {
    const got = await w.ask({ sql: check.sql }, 300000);
    const row = got.rows?.[0] ?? [];
    const keys = new Set(check.columns.filter((c, i) => row[i] === true).map(c => c.key));
    if (keys.size) padded = c => keys.has(c.key);
  }
  const compilers = new Map();
  const compiler = roles => {
    const k = JSON.stringify(roles ?? null);
    if (!compilers.has(k)) compilers.set(k, createCompiler(model, { dialect: 'polars', columnNames: 'dax', user: ORACLE_USER, userObjectId: ORACLE_OBJECT_ID, tableSource: source, ...(roles ? { roles } : {}), ...(padded ? { trailingSpaces: padded } : {}) }));
    return compilers.get(k);
  };
  for (const q of qs) {
    // Each EVALUATE of the query, in order: one is the answer itself, several its results.
    let all;
    try { all = compiler(q.roles).planSqlAll(q.dax, PLAN); } catch (err) { failed(q, err); continue; }
    const results = [];
    let bad = null;
    for (const { sql, columns } of all) {
      const t0 = performance.now();
      const got = await w.ask({ sql }, TIMEOUT_MS);
      if (got.timeout) {
        bad = new Error(`timeout: past ${TIMEOUT_MS / 1000} s`);
        w.p.kill();
        w = worker(dir, name);
        await w.ask(null, 300000);
        break;
      }
      times.push({ id: q.id, ms: Math.round(performance.now() - t0), bytes: sql.length, ...(/\bLATERAL\b/.test(sql) ? { lateral: true } : {}) });
      if (got.error) { bad = new Error(got.error); break; }
      const varCols = columns.map(c => c.type === 'variant');
      const rows = varCols.some(Boolean) ? got.rows.map(r => r.map((v, i) => { if (!varCols[i] || typeof v !== 'string') return v; try { return parseAnswer(v); } catch { return v; } })) : got.rows;
      results.push({ columns: columns.map(c => c.name), rows });
    }
    if (bad) { failed(q, bad); continue; }
    out(results.length === 1 ? { id: q.id, ...results[0] } : { id: q.id, results });
  }
  w.p.stdin.end();
}
if (process.env.DAXSQL_TIMES) writeFileSync(process.env.DAXSQL_TIMES, JSON.stringify(times.sort((a, b) => b.ms - a.ms), null, 1));

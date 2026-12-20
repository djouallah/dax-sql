// A second oracle: SQL written by hand for DuckDB, the way an engineer who knows the data would
// write it, one file per query (hand/<model>/<family>/<id>.sql), over the model's tables by their
// source names (store_sales, date_dim, ...), for every query of the suite Power BI answers, written
// from the DAX, the model and the data, never from dax-sql's SQL. As an engine of the suite
// (runner/run.mjs), its answers are held to Power BI's, which says the SQL means what the DAX means;
// at a TPC-DS scale factor (tools/tpcds/scale-engine.mjs) dax-sql's answers are held to its. A file
// of several statements answers a query of several EVALUATEs: one result each, in order.
//
//   node engines/hand/adapter.mjs <dax-sql checkout> <request.json>
//
// HAND_DUCKDB=<file>: the tables are that DuckDB file's (read only: tools/tpcds/scale.mjs writes
// it, the file dax-sql's SQL runs on at scale), not the request's CSVs. HAND_TIMEOUT (seconds): a
// query past it is interrupted. DAXSQL_TIMES: each query's time and its SQL's size, to that file.
// A query with no file has no answer: an error.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { engine, answerValue } from '../dax-sql/db.mjs';
import { stringifyAnswer } from '../../tools/answers.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const bimNames = new Map();
const modelOf = bim => {
  if (!bimNames.has(bim)) bimNames.set(bim, String(JSON.parse(readFileSync(bim, 'utf8').replace(/^﻿/, '')).name ?? '').replace(/^dax-conformance-/, ''));
  return bimNames.get(bim);
};
const e = await engine(process.argv[2]);
const request = JSON.parse(readFileSync(process.argv[3], 'utf8'));
const timeout = Number(process.env.HAND_TIMEOUT ?? 0) * 1000;
const fileCon = process.env.HAND_DUCKDB
  ? await (await e.DuckDBInstance.create(process.env.HAND_DUCKDB, { access_mode: 'READ_ONLY' })).connect()
  : null;
const dbs = new Map();
const times = [];
for (const q of request.queries) {
  let answer;
  // The runner's ids name the model (tpcds/bench/<id>), tools/tpcds/scale-engine.mjs's do not
  // (bench/<id>): the file under the request's model's folder (its model.bim's name,
  // dax-conformance-<model>), not another model's of the same family and id.
  const file = [q.id, `${modelOf(q.model)}/${q.id}`].map(p => join(here, `${p}.sql`)).find(existsSync);
  if (!file) answer = { id: q.id, error: 'no hand-written SQL' };
  else {
    const sql = readFileSync(file, 'utf8');
    let timer;
    try {
      const key = `${q.model}|${q.data}`;
      if (!fileCon && !dbs.has(key)) dbs.set(key, (await e.database(q.model, q.data)).con);
      const con = fileCon ?? dbs.get(key);
      if (timeout) timer = setTimeout(() => con.interrupt(), timeout);
      const t0 = performance.now();
      const statements = await con.extractStatements(sql);
      const results = [];
      for (let i = 0; i < statements.count; i++) {
        const reader = await (await statements.prepare(i)).runAndReadAll();
        results.push({ columns: reader.columnNames(), rows: reader.getRowsJS().map(r => r.map(answerValue)) });
      }
      const ms = Math.round(performance.now() - t0);
      times.push({ id: q.id, ms, bytes: sql.length });
      answer = results.length === 1 ? { id: q.id, ...results[0] } : { id: q.id, results };
    } catch (err) {
      answer = { id: q.id, error: timeout && /interrupt/i.test(err.message) ? `timeout (${timeout / 1000} s)` : err.message.split('\n')[0] };
    } finally { clearTimeout(timer); }
  }
  process.stdout.write(`${stringifyAnswer(answer)}\n`);
}
if (process.env.DAXSQL_TIMES) writeFileSync(process.env.DAXSQL_TIMES, JSON.stringify(times.sort((a, b) => b.ms - a.ms), null, 1));

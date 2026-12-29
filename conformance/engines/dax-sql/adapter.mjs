// dax-sql's adapter: reads the request (models, their data as CSV, DAX queries), compiles each
// query with the dax-sql checkout it is given and runs the SQL on DuckDB over that data, and
// writes one JSON answer per line: { id, columns, rows } or { id, error }.
//
//   node engines/dax-sql/adapter.mjs <dax-sql checkout> [--iceblood] <request.json>
//
// The checkout and the models are read by db.mjs. Every SQL is written from the plan as
// Substrait. DAXSQL_PLAN=1: the plan the optimizer's own passes make, not compile()'s.
// DAXSQL_ORPHANS=1: the compiler told, for each relationship, whether its many side holds a key the
// one side lacks (the orphans option), and whether its text keys meet by ignoring case alone
// (mixedCase), as the data says: the answers must be those without it.
// The text columns that hold trailing spaces are found with the compiler's own statement
// (trailingSpacesCheck) and given to it (the trailingSpaces option), as a host does: read trimmed,
// as Power BI loads them. DAXSQL_TRIM=0: not. A query with `semantics` (the runner's --import) is
// compiled for that kind of model.
import { readFileSync, writeFileSync } from 'node:fs';
import { engine, answerOf, deployed, CALLER } from './db.mjs';
import { stringifyAnswer } from '../../tools/answers.mjs';

const e = await engine(process.argv[2]);

// With DAXSQL_TIMES, each query's time to answer (ms, as the T-SQL adapter measures it), to that file.
const times = [];
const iceblood = process.argv[3] === '--iceblood' ? await import('../dax-sql-iceblood/adapter.mjs') : null;
const request = JSON.parse(readFileSync(process.argv[iceblood ? 4 : 3], 'utf8'));
const dbs = new Map();
for (const q of request.queries) {
  let answer;
  try {
    const key = `${q.model}|${q.data}`;
    if (!dbs.has(key)) {
      const d = await e.database(q.model, q.data);
      dbs.set(key, { ...d, executor: iceblood && await iceblood.open(d.con), compilers: new Map(), options: new Map() });
    }
    const db = dbs.get(key), semantics = q.semantics ?? null;
    if (!db.options.has(semantics)) db.options.set(semantics, await e.hostOptions(db, { orphans: !!process.env.DAXSQL_ORPHANS, trim: process.env.DAXSQL_TRIM !== '0', semantics }));
    const k = JSON.stringify([semantics, q.roles ?? null]);
    if (!db.compilers.has(k)) db.compilers.set(k, e.createCompiler(deployed(db.model, semantics), { ...CALLER, ...(q.roles ? { roles: q.roles } : {}), ...db.options.get(semantics) }));
    answer = await answerOf(db.compilers.get(k), q.dax, async sql => {
      const t0 = performance.now();
      const result = db.executor ? await db.executor.run(sql) : await db.con.runAndReadAll(sql);
      times.push({ id: q.id, ms: Math.round(performance.now() - t0), bytes: sql.length });
      return db.executor ? result : result.getRowsJS();
    }, { optimize: !!process.env.DAXSQL_PLAN });
  } catch (err) {
    answer = { error: `${err.code ? `${err.code}: ` : ''}${err.message.split('\n')[0]}` };
  }
  process.stdout.write(`${stringifyAnswer({ id: q.id, ...answer })}\n`);
}
for (const db of dbs.values()) await db.executor?.close();
if (process.env.DAXSQL_TIMES) writeFileSync(process.env.DAXSQL_TIMES, JSON.stringify(times.sort((a, b) => b.ms - a.ms), null, 1));

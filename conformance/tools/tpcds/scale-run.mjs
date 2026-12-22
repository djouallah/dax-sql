// Every tpcds query of the suite on the model's tables at a TPC-DS scale factor (a DuckDB file
// tools/tpcds/scale.mjs writes): each compiled by this checkout and run on DuckDB, timed, and its
// answer held to the same query through the plan the optimizer makes (planSql, decorrelated by
// another pass), a second SQL of the same query that DuckDB runs another way.
//   node tools/tpcds/scale-run.mjs <sf.duckdb> [--timeout 120] [--grep regex] [--no-agree] [--report out.json] [--gate]
//   [--answers out.json] [--max-rows 100000]
// --answers: each query's answer as a count of rows and a hash of them (as norm() writes them), for
// another engine's to be held to (tools/tpcds/scale-engine.mjs).
// --gate (.github/workflows/scale.yml, a release gate): fails when a query fails or times out on
// DuckDB, or the compiler refuses one that Power BI answers (golden/tpcds).
// A query past the timeout is interrupted. The report lists the slowest queries, those that
// error, and those whose two answers differ.
// Each query's run is profiled (DuckDB's JSON profile): the rows its operators produce against the
// rows it reads (intermediate rows per row read: C_out, the sum of intermediate results, over the
// input), and the largest operator's output against the largest table it reads (the blowup: more
// rows than any table holds is rows multiplied, a cross product or a nested loop). A sound query
// never produces more rows than its largest table; one that produces twice as many, in half a
// second or more, is listed. Rows per row read is in the report only: it counts the operators
// that read the same rows as much as rows multiplied.
import { appendFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { loadQueries, loadGoldens, modelDir } from '../suite.mjs';
import { engine, value } from '../../engines/dax-sql/db.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i < 0 ? d : args.splice(i, 2)[1]; };
const flag = name => { const i = args.indexOf(name); return i >= 0 && !!args.splice(i, 1); };
const timeout = Number(opt('--timeout', 120)) * 1000;
const grep = opt('--grep', null);
const report = opt('--report', null);
const agree = !flag('--no-agree');
const maxRows = Number(opt('--max-rows', 100000));
const gate = flag('--gate');
const answersFile = opt('--answers', null);
// --compiler <dir>: another dax-sql checkout's compiler (Stable: the stable commit's), run on this
// one's queries and data.
const compilerDir = opt('--compiler', null);
const answers = {};
const [file] = args;
if (!file) throw new Error('usage: scale-run.mjs <sf.duckdb> [--timeout 120] [--grep regex] [--no-agree] [--report out.json]');

const root = new URL('../../../', import.meta.url);
const e = await engine(compilerDir ?? root.pathname.replace(/^\/([A-Za-z]:)/, '$1'));
const require = createRequire(new URL('package.json', root));
const { DuckDBInstance, JSDuckDBValueConverter } = require('@duckdb/node-api');
const con = await (await DuckDBInstance.create(file, { access_mode: 'READ_ONLY' })).connect();
const db = await e.database(join(modelDir('tpcds'), 'model.bim'), null, con);
const profileFile = join(tmpdir(), `dax-scale-profile-${process.pid}.json`).split('\\').join('/');
await con.run(`SET enable_profiling = 'json'`);
await con.run(`SET profiling_output = '${profileFile}'`);
// The query's profile: rows read, rows produced, the largest operator's and the largest scan's.
function profile() {
  try {
    const p = JSON.parse(readFileSync(profileFile, 'utf8'));
    let peak = 0, scan = 0;
    const walk = n => {
      if (/TABLE_SCAN/.test(n.type)) scan = Math.max(scan, n.intermediate_rows ?? 0);
      else if (n.type !== 'RESULT_COLLECTOR') peak = Math.max(peak, n.intermediate_rows ?? 0);
      (n.children ?? []).forEach(walk);
    };
    (p.operator ?? []).forEach(walk);
    return { read: p.query?.total_rows_scanned ?? null, produced: p.query?.total_intermediate_rows ?? null, peak, scan };
  } catch { return null; }
}
const compilers = new Map();
const compiler = roles => {
  const k = JSON.stringify(roles);
  if (!compilers.has(k)) compilers.set(k, e.createCompiler(db.model, { columnNames: 'dax', ...(roles ? { roles } : {}) }));
  return compilers.get(k);
};

// A query's answer streamed: its rows counted, kept while there are --max-rows at most (at SF10 an
// answer of 28 million rows is no answer to hold in memory, nor one another engine is held to).
async function run(sql) {
  const timer = setTimeout(() => con.interrupt(), timeout);
  const t0 = performance.now();
  try {
    const result = await con.stream(sql);
    let n = 0, rows = [];
    for (let ch; (ch = await result.fetchChunk()) && ch.rowCount;) {
      n += ch.rowCount;
      if (n > maxRows) { rows = null; continue; }
      const cols = ch.convertColumns(JSDuckDBValueConverter);
      for (let i = 0; i < ch.rowCount; i++) rows.push(cols.map(c => value(c[i])));
    }
    return { ms: performance.now() - t0, n, rows, prof: profile() };
  } catch (err) {
    const ms = performance.now() - t0;
    return { ms, error: ms >= timeout - 50 ? `timeout (${timeout / 1000} s)` : err.message.split('\n')[0] };
  } finally { clearTimeout(timer); }
}
// Two answers the same as bags of rows, numbers to 9 significant digits (a sum's order of adding).
const norm = rows => rows.map(r => JSON.stringify(r.map(v => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(9)) : v)))).sort();
const same = (a, b) => { const x = norm(a), y = norm(b); return x.length === y.length && x.every((r, i) => r === y[i]); };

const queries = loadQueries({ model: 'tpcds' }).filter(q => !grep || new RegExp(grep).test(`${q.family}/${q.id}`));
const results = [];
const t0 = performance.now();
for (const q of queries) {
  const r = { id: `${q.family}/${q.id}` };
  results.push(r);
  // A query of several EVALUATEs: each statement run, their times added, their rows one after another.
  // A SELECT (the SQL front end) is one statement, compiled as one (as the adapter does).
  let sqls;
  try { const c = compiler(q.roles); sqls = (c.isSql(q.dax) ? [c.compile(q.dax)] : c.compileAll(q.dax)).map(s => s.sql); } catch (err) { r.compileError = `${err.code ? `${err.code}: ` : ''}${err.message.split('\n')[0]}`; continue; }
  let a = null;
  for (const one of sqls) {
    const b = await run(one);
    a = !a ? b : { ms: a.ms + b.ms, n: a.n + (b.n ?? 0), rows: a.rows && b.rows ? [...a.rows, ...b.rows] : null, prof: a.prof, error: a.error ?? b.error };
    if (a.error) break;
  }
  const sql = sqls.join(';\n');
  r.ms = Math.round(a.ms); r.bytes = sql.length;
  // DAX's own run-time error, raised by the SQL (a fixed decimal past its range at SF10): the
  // query's answer, as DAX's; any other error the engine's.
  if (a.error && /DAX: /.test(a.error)) { r.daxError = a.error.replace(/^.*?DAX: /, ''); console.log(`DAX error ${r.id}: ${r.daxError}`); continue; }
  if (a.error) { r.error = a.error; console.log(`error ${r.id}: ${a.error}`); continue; }
  r.rows = a.n;
  if (a.prof) {
    r.read = a.prof.read; r.produced = a.prof.produced;
    r.perRow = a.prof.read ? Number((a.prof.produced / a.prof.read).toFixed(2)) : null;
    r.blowup = a.prof.scan ? Number((a.prof.peak / a.prof.scan).toFixed(2)) : null;
  }
  if (answersFile && a.rows) answers[r.id] = { rows: a.n, hash: createHash('sha1').update(norm(a.rows).join('\n')).digest('hex') };
  if (r.ms > 2000) console.log(`slow ${r.id}: ${r.ms} ms`);
  if (agree && sqls.length === 1) {
    const b = await run(compiler(q.roles).planSql(q.dax, { optimize: true }).sql);
    r.otherMs = Math.round(b.ms);
    if (b.error) r.otherError = b.error;
    else if (a.rows && b.rows && !same(a.rows, b.rows)) r.differs = true;
  }
  if (results.length % 100 === 0) console.log(`… ${results.length}/${queries.length}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
}

const ran = results.filter(r => r.ms != null && !r.error);
const total = ran.reduce((s, r) => s + r.ms, 0);
const pct = p => { const v = ran.map(r => r.ms).sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : 0; };
const line = r => `| ${r.id} | ${r.ms ?? ''} | ${r.otherMs ?? ''} | ${r.rows ?? ''} | ${(r.compileError ?? r.error ?? r.otherError ?? (r.daxError ? `DAX's error: ${r.daxError}` : '') ?? '') || (r.differs ? 'the two answers differ' : '').replaceAll('|', '\\|').slice(0, 160)} |`;
const bad = results.filter(r => r.compileError || r.error || r.otherError || r.differs);
// Rows multiplied: an operator producing twice the largest table's rows or more, in a query of half
// a second or more (rows per row read only says how many operators read the same rows: not a flag).
const multiplied = ran.filter(r => r.blowup >= 2 && r.ms >= 500).sort((a, b) => b.blowup - a.blowup);
const M = x => (x == null ? '' : x >= 1e6 ? `${(x / 1e6).toFixed(1)} M` : x >= 1e3 ? `${(x / 1e3).toFixed(0)} k` : `${x}`);
const mline = r => `| ${r.id} | ${r.ms} | ${M(r.read)} | ${M(r.produced)} | ${r.perRow ?? ''} | ${r.blowup ?? ''} |`;
const head = '| query | ms | optimized ms | rows | |\n|---|---|---|---|---|';
const summary = [
  `### tpcds at scale (${file.replace(/\\/g, '/').split('/').pop()}): ${queries.length} queries`, '',
  `${ran.length} ran in ${(total / 1000).toFixed(1)} s (median ${pct(0.5)} ms, p90 ${pct(0.9)} ms, p99 ${pct(0.99)} ms, max ${pct(1)} ms); `
    + `${results.filter(r => r.compileError).length} refused by the compiler, ${results.filter(r => r.error).length} failed or timed out on DuckDB, ${results.filter(r => r.daxError).length} raised DAX's error`
    + (agree ? `, ${results.filter(r => r.differs).length} answer otherwise optimized, ${results.filter(r => r.otherError).length} fail optimized` : ''), '',
  '#### The slowest 25', '', head, ...[...ran].sort((a, b) => b.ms - a.ms).slice(0, 25).map(line), '',
  ...(bad.length ? ['#### Errors and disagreements', '', head, ...bad.map(line), ''] : []),
  `#### Rows multiplied: ${multiplied.length} (an operator with twice the largest table's rows or more, in 500 ms or more)`, '',
  ...(multiplied.length ? ['| query | ms | rows read | rows produced | per row read | blowup |', '|---|---|---|---|---|---|', ...multiplied.slice(0, 40).map(mline), ''] : []),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
if (report) writeFileSync(report, JSON.stringify(results, null, 1));
if (answersFile) writeFileSync(answersFile, JSON.stringify(answers));
if (gate) {
  const goldens = new Map();
  const golden = id => { const [family, q] = id.split('/'); if (!goldens.has(family)) goldens.set(family, loadGoldens('tpcds', family)); return goldens.get(family)[q]; };
  const failed = results.filter(r => r.error || r.otherError || r.differs || (r.compileError && !golden(r.id)?.error));
  for (const r of failed) console.log(`::error::${r.id}: ${r.error ?? r.otherError ?? (r.differs ? 'the two answers differ' : `refused, Power BI answers it: ${r.compileError}`)}`);
  process.exit(failed.length ? 1 : 0);
}

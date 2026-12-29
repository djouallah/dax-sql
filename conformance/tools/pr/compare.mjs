// Main and a pull request side by side on DuckDB, over the suite's models (pr.yml's compare job):
//   random   fresh random queries (fuzz-grammar.mjs wide, fuzz-sql.mjs; the seed is the run's, so
//            nobody can prepare for them), as Direct Lake and as Import: those answered otherwise,
//            with both answers, for Power BI to say who is right
//   added    the pull request's new queries: main's answer, and its own however the SQL is made
//   engines  how many of the suite's queries have other SQL on the engines not run here
// A query whose answer moves with the order DuckDB returns rows in is left out: it has no one answer.
//
//   node conformance/tools/pr/compare.mjs <main checkout> <pull request checkout> --seed <n> --out <file>
//     [--added <file: paths, one a line>] [--count 250] [--sql 60] [--every 4]
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { engine, answerOf, CALLER } from '../../engines/dax-sql/db.mjs';
import { ROOT, loadQueries, modelDir, parseQuery } from '../suite.mjs';
import { CONFIG, generator } from '../fuzz-grammar.mjs';
import { ordered } from '../rows.mjs';
import { same } from '../determinism.mjs';
import { stringifyAnswer } from '../answers.mjs';
import { question } from './rules.mjs';
import { CAPS } from './verdict.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const [mainDir, prDir] = args;
const SEED = Number(opt('seed', 1)), COUNT = Number(opt('count', 250)), SQL = Number(opt('sql', 60)), EVERY = Number(opt('every', 4));
const MODES = ['directlake', 'import'], OTHER = ['tsql', 'polars', 'sparksql'];

const pr = await engine(prDir), main = await engine(mainDir, { DuckDBInstance: pr.DuckDBInstance });
const alike = (a, b, dax) => same({ ...a, ordered: ordered(dax) }, { ...b, ordered: ordered(dax) });

// A model's data in one DuckDB for both, and in another that returns rows in any order.
async function open(model) {
  const file = join(modelDir(model), 'model.bim'), data = join(modelDir(model), 'data');
  const p = await pr.database(file, data), m = await main.database(file, data, p.con);
  let loose = null;
  const compilers = new Map();
  const compiler = async (side, semantics, roles, orphans) => {
    const k = JSON.stringify([side, semantics, roles, orphans]);
    if (!compilers.has(k)) {
      const [e, db] = side === 'pr' ? [pr, p] : [main, m];
      compilers.set(k, e.createCompiler(db.model, { ...CALLER, ...(roles ? { roles } : {}), ...await e.hostOptions(db, { semantics: semantics === 'import' ? semantics : null, orphans }) }));
    }
    return compilers.get(k);
  };
  const run = con => async sql => (await con.runAndReadAll(sql)).getRowsJS();
  return {
    model: m.model,
    answer: async (side, q, semantics, { optimize = false, orphans = false } = {}) => answerOf(await compiler(side, semantics, q.roles, orphans), q.dax, run(p.con), { optimize }),
    unordered: async (side, q, semantics) => {
      if (!loose) {
        process.env.DAXSQL_UNORDERED = '1';
        loose = (await pr.database(file, data)).con;
        delete process.env.DAXSQL_UNORDERED;
      }
      return answerOf(await compiler(side, semantics, q.roles, false), q.dax, run(loose));
    },
    compiler: (side, roles) => compiler(side, null, roles, false),
  };
}

// The random queries of a model: DAX, and SELECTs with the DAX each stands for (as main reads it).
function drawn(model) {
  const g = generator(model, SEED, { wide: true });
  const out = Array.from({ length: COUNT }, () => g.query());
  const family = `pr-random-${process.pid}`, dir = join(ROOT, 'queries', model, family);
  const made = spawnSync(process.execPath, [join(ROOT, 'tools', 'fuzz-sql.mjs'), model, String(SQL), String(SEED), family], { encoding: 'utf8' });
  if (existsSync(dir)) {
    if (made.status === 0) for (const f of readdirSync(dir).sort()) { const dax = readFileSync(join(dir, f), 'utf8'); out.push({ dax, roles: parseQuery(dax).roles, sql: true }); }
    rmSync(dir, { recursive: true });
  }
  return out;
}

const added = new Set(opt('added') ? readFileSync(opt('added'), 'utf8').split(/\r?\n/).filter(Boolean) : []);
const news = added.size ? loadQueries().map(q => ({ ...q, key: `${q.model}/${q.family}/${q.id}` })).filter(q => added.has(`conformance/queries/${q.key}.${q.sql ? 'sql' : 'dax'}`)) : [];
const random = { asked: 0, total: 0, unsettled: 0, changed: [] }, answers = [];
for (const model of [...new Set([...Object.keys(CONFIG), ...news.map(q => q.model)])]) {
  const db = await open(model);
  for (const q of news.filter(x => x.model === model)) {
    const entry = { key: q.key };
    for (const m of MODES) {
      entry[m] = { main: await db.answer('main', q, m), pr: {
        plain: await db.answer('pr', q, m), optimized: await db.answer('pr', q, m, { optimize: true }),
        'orphans known': await db.answer('pr', q, m, { orphans: true }), 'rows in any order': await db.unordered('pr', q, m),
      } };
    }
    answers.push(entry);
  }
  if (!CONFIG[model]) continue;
  for (const q of drawn(model)) for (const semantics of MODES) {
    random.asked++;
    const a = await db.answer('main', q, semantics), b = await db.answer('pr', q, semantics);
    if (alike(a, b, q.dax)) continue;
    if (!alike(a, await db.unordered('main', q, semantics), q.dax) || !alike(b, await db.unordered('pr', q, semantics), q.dax)) { random.unsettled++; continue; }
    random.total++;
    let ask = q.dax;
    if (q.sql) { const { dax, limit, offset } = (await db.compiler('main', q.roles)).sqlToDax(q.dax); if (limit != null || offset != null) continue; ask = dax; }
    if (question(ask) || [a, b].some(x => (x.rows?.length ?? 0) > 2000)) continue;
    random.changed.push({ model, semantics, dax: q.dax, ...(q.sql && { ask }), roles: q.roles ?? null, main: a, pr: b });
  }
}
// As many as Power BI is asked, spread over all of them.
const step = Math.max(1, random.changed.length / CAPS.random);
random.changed = Array.from({ length: Math.min(CAPS.random, random.changed.length) }, (_, i) => random.changed[Math.floor(i * step)]);

// The SQL written for the engines not run here, of every nth query of the suite.
const engines = { sampled: 0, changed: Object.fromEntries(OTHER.map(d => [d, 0])) };
const read = { main: new Map(), pr: new Map() };
const written = async (side, e, q, dialect) => {
  const k = JSON.stringify([q.model, q.roles, dialect]);
  if (!read[side].has(k)) {
    const { tmslToModel } = await import(new URL('formats/tmsl.js', `file:///${e.root.replace(/\\/g, '/').replace(/^\//, '')}/`));
    read[side].set(k, e.createCompiler(tmslToModel(JSON.parse(readFileSync(join(modelDir(q.model), 'model.bim'), 'utf8'))), { ...CALLER, dialect, ...(q.roles ? { roles: q.roles } : {}) }));
  }
  try { return read[side].get(k).compile(q.dax).sql; } catch (err) { return `error ${err.message}`; }
};
let last;
for (const [i, q] of loadQueries().entries()) {
  if (i % EVERY) continue;
  if (q.model !== last) { read.main.clear(); read.pr.clear(); last = q.model; }
  engines.sampled++;
  for (const d of OTHER) if (await written('main', main, q, d) !== await written('pr', pr, q, d)) engines.changed[d]++;
}

writeFileSync(opt('out'), stringifyAnswer({ seed: SEED, random, added: answers, engines }));
console.log(`seed ${SEED}: ${random.total} of ${random.asked} random queries answered otherwise (${random.changed.length} kept for Power BI, ${random.unsettled} more with no one answer); ${answers.length} new queries; other engines' SQL changed: ${JSON.stringify(engines)}`);

// The tpcds queries' SQL of several checkouts, timed on Fabric's SQL endpoint: one query at a time,
// every checkout in turn in each round, another first each time. A run of scale.yml there is one
// sample of each query, eight at once, on a capacity whose speed changes by the minute (the same SQL
// in 0.3 s and in 27 s): not enough to tell a slower plan.
//   node tools/tpcds/fabric-ab.mjs --grep regex [--rounds 3] [--report out.json] [--plans dir] <checkout> <checkout> …
// Each checkout's compiler is given to this one's adapter (engines/dax-sql-tsql), which reads TSQL_HOST,
// TSQL_DB, TSQL_MODEL (the tables: tpcds_sf1) and TSQL_TOKEN. --plans: each query's estimated plan
// too. A checkout is named by its folder. The answers are compared. A measure, not a gate: it exits 0.
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadQueries, modelDir } from '../suite.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i < 0 ? d : args.splice(i, 2)[1]; };
const grep = opt('--grep', null), rounds = Number(opt('--rounds', 3)), report = opt('--report', null), plans = opt('--plans', null);
const dirs = args.map(d => resolve(d));
if (!grep || !dirs.length) throw new Error('usage: fabric-ab.mjs --grep regex [--rounds 3] <checkout> <checkout> …');

const adapter = fileURLToPath(new URL('../../engines/dax-sql-tsql/adapter.mjs', import.meta.url));
const model = modelDir('tpcds'), work = mkdtempSync(join(tmpdir(), 'dax-fabric-ab-'));
const request = join(work, 'request.json'), timesFile = join(work, 'times.json');
const queries = loadQueries({ model: 'tpcds' }).map(q => ({ ...q, key: `${q.family}/${q.id}` })).filter(q => new RegExp(grep).test(q.key));
writeFileSync(request, JSON.stringify({ queries: queries.map(q => ({ id: q.key, model: resolve(model, 'model.bim'), data: resolve(model, 'data'), dax: q.dax, roles: q.roles })) }));

const norm = rows => rows.map(r => JSON.stringify(r.map(v => (typeof v === 'number' && Number.isFinite(v) ? Number(v.toPrecision(9)) : v)))).sort();
const results = queries.map(q => ({ id: q.key, at: Object.fromEntries(dirs.map(d => [basename(d), { ms: [], bytes: null, answers: [] }])) }));
const of = new Map(results.map(r => [r.id, r]));
for (let n = 0; n < rounds; n++) {
  for (let i = 0; i < dirs.length; i++) {
    const dir = dirs[(i + n) % dirs.length], name = basename(dir), env = { ...process.env, TSQL_SESSIONS: '1', TSQL_TIMES: timesFile };
    if (plans && n === 0) { env.TSQL_PLANS = resolve(plans, name); mkdirSync(env.TSQL_PLANS, { recursive: true }); }
    writeFileSync(timesFile, '[]');
    const run = spawnSync(process.execPath, [adapter, dir, request], { env, encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'inherit'] });
    for (const t of JSON.parse(readFileSync(timesFile, 'utf8'))) { const x = of.get(t.id).at[name]; x.ms.push(t.ms); x.bytes = t.bytes; }
    for (const line of run.stdout.split('\n').filter(Boolean)) {
      const a = JSON.parse(line), rows = a.rows ?? a.results?.flatMap(r => r.rows);
      of.get(a.id).at[name].answers.push(a.error ? `error: ${a.error}` : createHash('sha1').update(norm(rows).join('\n')).digest('hex'));
    }
    console.log(`round ${n + 1}, ${name}: ${run.status === 0 ? 'done' : `the adapter exited ${run.status}`}`);
  }
}

const names = dirs.map(d => basename(d));
const cell = x => [...x.ms, ...x.answers.filter(a => a.startsWith('error')).map(a => (/timeout/i.test(a) ? 'timeout' : 'error'))].join(' ');
const best = x => (x.ms.length ? Math.min(...x.ms) : null);
const answers = r => new Set(names.flatMap(n => r.at[n].answers.filter(a => !a.startsWith('error')))).size;
const summary = [
  `### ${queries.length} queries on Fabric, ${rounds} rounds, one at a time: every time (ms)`, '',
  `| query | ${names.join(' | ')} | |`, `|---|${names.map(() => '---').join('|')}|---|`,
  ...results.map(r => `| ${r.id.split('/').pop()} | ${names.map(n => cell(r.at[n])).join(' | ')} | ${answers(r) > 1 ? 'answers differ' : ''} |`), '',
  `The best of each, added up (the queries every one answered): ${(all => names.map(n => `${n} ${(all.reduce((s, r) => s + best(r.at[n]), 0) / 1000).toFixed(1)} s`).join(', '))(results.filter(r => names.every(n => best(r.at[n]) != null)))}`,
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
if (report) { if (!existsSync(resolve(report, '..'))) mkdirSync(resolve(report, '..'), { recursive: true }); writeFileSync(report, JSON.stringify(results, null, 1)); }

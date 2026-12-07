// What of a blind round joins the suite (blind.yml): the queries dax-sql did not answer as Power BI
// did at first contact, and those that ask something the model's suite does not, a function as an
// argument of another (at its place: CALCULATE's expression or its filters), or under an
// operator; for a SELECT, an aggregate by or under a table it was not asked with (sqlPatterns).
// The others ask again what the suite asks already; they are removed with their goldens, so the suite's count is of queries that each test something. The round's score, over
// every query it asked, stays in blind/history.jsonl. A query the compiler, its tests, DESIGN.md or a
// commit names (a bug it showed, a timing it set) stays too.
//   node conformance/tools/novel.mjs <family> [<report.json> <answers.json>] [--dry]
// The suite it is held to: every family but the blind rounds after this one (a round's name sorts
// by its date), the round's own kept queries before it in order.
import { execSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadQueries, loadGoldens } from './suite.mjs';
import { parseQuery } from '../../src/parser.js';
import { parseSql } from '../../src/sql.js';

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const [family, reportFile, answersFile] = args.filter(a => a !== '--dry');
if (!family) throw new Error('usage: node conformance/tools/novel.mjs <family> [<report.json> <answers.json>] [--dry]');

// A query's patterns: each function under the function (and argument place) or operator it is in.
export function patterns(dax) {
  const out = new Set();
  const walk = (n, parent) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(x => walk(x, parent));
    if (n.k === 'call') {
      out.add(`${parent}>${n.fn}`);
      n.args?.forEach((a, i) => walk(a, `${n.fn}#${Math.min(i, 3)}`));
      return;
    }
    const here = n.k === 'bin' ? n.op : n.k === 'not' || n.k === 'neg' || n.k === 'in' ? n.k : parent;
    for (const [k, v] of Object.entries(n)) if (k !== 'pos') walk(v, here);
  };
  walk(parseQuery(dax), 'EVALUATE');
  return out;
}

// A SELECT's (the SQL front end's): each aggregate by each table it is grouped by, or its total,
// and under each table its WHERE filters, rolled up or not; so a round keeps a measure asked by
// or under a table it never was, a relationship the suite has not crossed it with.
export function sqlPatterns(sql) {
  const q = parseSql(sql), out = new Set();
  const lc = s => String(s).toLowerCase();
  const tables = (e, acc = new Set()) => {
    if (!e || typeof e !== 'object') return acc;
    if (Array.isArray(e)) { e.forEach(x => tables(x, acc)); return acc; }
    if (e.k === 'name' && e.parts.length === 2) acc.add(lc(e.parts[0]));
    for (const [k, v] of Object.entries(e)) if (k !== 'src' && k !== 'pos') tables(v, acc);
    return acc;
  };
  const isAgg = e => e.k === 'call' && /^(AGG|MEASURE|SUM|MIN|MAX|AVG|COUNT)$/i.test(e.fn);
  const aggs = [], by = new Set();
  const walk = e => {
    if (!e || typeof e !== 'object') return;
    if (Array.isArray(e)) return e.forEach(walk);
    if (isAgg(e)) { const a = e.args[0]; aggs.push(`${/^(AGG|MEASURE)$/i.test(e.fn) ? '' : `${e.fn.toUpperCase()}${e.distinct ? ' DISTINCT' : ''} `}${a?.k === 'name' ? a.parts.map(lc).join('.') : '*'}`); return; }
    if (e.k === 'name' && e.parts.length === 2) by.add(lc(e.parts[0]));
    for (const [k, v] of Object.entries(e)) if (k !== 'src' && k !== 'pos') walk(v);
  };
  walk(q.select.map(s => s.e));
  const under = tables(q.where), rolled = (q.groupBy ?? []).some?.(g => g.k === 'call' && g.fn === 'ROLLUP') ? ' rolled up' : '';
  for (const a of aggs) {
    if (!by.size) out.add(`${a} total`);
    for (const t of by) out.add(`${a} by ${t}${rolled}`);
    for (const t of under) out.add(`${a} under ${t}`);
  }
  return out;
}
const patternsOf = q => (q.sql ? sqlPatterns(q.dax) : patterns(q.dax));

const all = loadQueries();
const round = all.filter(q => q.family === family);
if (!round.length) throw new Error(`no queries in family ${family}`);
const isRound = f => /^blind\d{8}/.test(f);
const known = new Map();
for (const q of all) {
  if (q.family === family || (isRound(q.family) && q.family > family)) continue;
  let p;
  try { p = patternsOf(q); } catch { continue; }
  if (!known.has(q.model)) known.set(q.model, new Set());
  for (const x of p) known.get(q.model).add(x);
}

// First contact: the runner's outcome, a rejection matched when dax-sql rejected it too (blind.mjs).
const report = reportFile ? new Map(JSON.parse(readFileSync(reportFile, 'utf8')).queries.map(q => [q.id, q.outcome])) : null;
const answers = answersFile ? JSON.parse(readFileSync(answersFile, 'utf8')) : {};
const missed = q => {
  if (!report) return false;
  const key = `${q.model}/${q.family}/${q.id}`, g = loadGoldens(q.model, q.family)[q.id];
  if (!g) return true;
  if (g.error) return !answers[key]?.error;
  return report.get(key) !== 'match';
};

// The names the repository gives: the compiler's and its tests' text, DESIGN.md, the commits'.
const repo = join(ROOT, '..'), texts = [];
const walkText = d => {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    const f = join(d, e.name);
    if (e.isDirectory()) walkText(f); else if (/\.(js|mjs|md)$/.test(e.name)) texts.push(readFileSync(f, 'utf8'));
  }
};
for (const d of ['src', 'test', 'formats']) if (existsSync(join(repo, d))) walkText(join(repo, d));
if (existsSync(join(repo, 'DESIGN.md'))) texts.push(readFileSync(join(repo, 'DESIGN.md'), 'utf8'));
try { texts.push(execSync('git log --format=%B', { cwd: repo, maxBuffer: 1 << 28 }).toString()); } catch { /* no history */ }
const named = new Set(texts.join('\n').match(new RegExp(`${family}-\\d{4}`, 'g')) ?? []);

const kept = [], dropped = [];
for (const q of round) {
  const seen = known.get(q.model) ?? new Set();
  known.set(q.model, seen);
  let mine;
  try { mine = [...patternsOf(q)]; } catch { kept.push({ q, why: 'not read' }); continue; }
  const fresh = mine.filter(x => !seen.has(x));
  for (const x of fresh) seen.add(x);
  if (missed(q)) kept.push({ q, why: 'missed at first contact' });
  else if (named.has(q.id)) kept.push({ q, why: 'named in the repository' });
  else if (fresh.length) kept.push({ q, why: fresh.join(' ') });
  else dropped.push(q);
}

const MISSED = 'missed at first contact', NAMED = 'named in the repository';
const by = () => [...new Set(round.map(q => q.model))].sort().map(m => {
  const k = kept.filter(x => x.q.model === m), d = dropped.filter(q => q.model === m);
  const n = why => k.filter(x => x.why === why).length;
  return `| ${m} | ${k.length + d.length} | ${n(MISSED)} | ${n(NAMED)} | ${k.length - n(MISSED) - n(NAMED)} | ${d.length} |`;
});
console.log(`## What of ${family} joins the suite\n`);
console.log('| model | asked | missed at first contact | named in the repository | a new pattern | asked already (removed) |\n|---|---|---|---|---|---|');
console.log(by().join('\n'));
if (dry) {
  for (const { q, why } of kept) console.log(`${q.model}/${q.id}: ${why}`);
  process.exit(0);
}
for (const q of dropped) rmSync(join(ROOT, 'queries', q.model, family, `${q.id}.${q.sql ? 'sql' : 'dax'}`));
// The goldens as the Oracle wrote them (one space a level), entries cut as text: a JSON round trip
// would write Power BI's 2000.0 as 2000.
for (const m of new Set(dropped.map(q => q.model))) {
  const file = join(ROOT, 'golden', m, `${family}.json`);
  if (!existsSync(file)) continue;
  const gone = new Set(dropped.filter(q => q.model === m).map(q => q.id));
  const lines = readFileSync(file, 'utf8').replace(/\r\n/g, '\n').split('\n'), out = [];
  for (let i = 0; i < lines.length; i++) {
    const key = /^ "([^"]+)": \{$/.exec(lines[i])?.[1];
    if (key && gone.has(key)) { while (!/^ \},?$/.test(lines[i])) i++; continue; }
    out.push(lines[i]);
  }
  // The last entry left loses its comma.
  const close = out.lastIndexOf('}');
  if (close > 0 && out[close - 1] === ' },') out[close - 1] = ' }';
  const text = out.join('\n');
  JSON.parse(text);
  writeFileSync(file, text);
}

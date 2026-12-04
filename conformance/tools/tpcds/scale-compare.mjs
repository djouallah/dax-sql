// The engines' runs of the tpcds queries at scale side by side (.github/workflows/scale.yml): each
// engine's time against DuckDB's on the queries both answered, its answers against DuckDB's, the
// slowest queries with every engine's time, and the queries out of line across engines: on each
// pair of engines, a query whose ratio is --bad times the pair's median ratio or more (each engine
// has a speed of its own; the median takes it out) and --bad-ms slower at least, either way: that
// dialect's SQL is bad on it, or that engine has a bug. The SQL written by hand (hand.json, held to
// Power BI's answers by conformance.yml) is an oracle of the answers only: every engine's answers
// are held to DuckDB's, and the queries where the hand's differ from them are listed (a dax-sql bug
// the small data hid, or a hand-written file wrong at scale). Its times are not compared: it is written
// knowing the data.
//   node tools/tpcds/scale-compare.mjs <dir with duckdb.json and <engine>.json reports> [--top 25] [--bad 5] [--bad-ms 500]
//     [--base <duckdb.json at a tenth of the scale factor> [--grows 15] [--grows-ms 300]]
// --base: how each query's time on DuckDB grows with the data, ten times as much: about ten times
// for a sound query; those --grows times or more (and --grows-ms at least at the scale factor) are
// listed, the furthest first.
// duckdb.json is tools/tpcds/scale-run.mjs's report (ms, bytes, rows, error); another engine's is
// tools/tpcds/scale-engine.mjs's (ms, bytes, outcome: same, differs, error, timeout).
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, d) => (args.includes(name) ? Number(args.splice(args.indexOf(name), 2)[1]) : d);
const top = opt('--top', 25), badRatio = opt('--bad', 5), badMs = opt('--bad-ms', 500), grows = opt('--grows', 15), growsMs = opt('--grows-ms', 300);
const baseFile = args.includes('--base') ? args.splice(args.indexOf('--base'), 2)[1] : null;
const [dir] = args;
const reports = new Map();
for (const f of readdirSync(dir).filter(x => x.endsWith('.json') && x !== 'answers.json')) {
  const name = f.slice(0, -5);
  const rows = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  reports.set(name, new Map(rows.map(r => [r.id, name === 'duckdb'
    ? { ms: r.error || r.compileError || r.daxError ? null : r.ms, bytes: r.bytes, outcome: r.error ? (/timeout/.test(r.error) ? 'timeout' : 'error') : r.compileError || r.daxError ? 'refused' : 'same' }
    : { ms: r.outcome === 'same' || r.outcome === 'differs' ? r.ms : null, bytes: r.bytes, outcome: r.outcome }])));
}
if (!reports.has('duckdb')) { console.log('no DuckDB report'); process.exit(0); }
const engines = ['duckdb', ...[...reports.keys()].filter(e => e !== 'duckdb').sort()];
// The engines whose times compare: dax-sql's SQL, not the hand's.
const timed = engines.filter(e => e !== 'hand');
const D = reports.get('duckdb');
// The queries an engine and DuckDB both answered: their times compare (one that fails or times
// out on a query has no time for it).
const both = e => [...D.keys()].filter(id => D.get(id)?.ms != null && reports.get(e).get(id)?.ms != null);
const sum = (e, ids) => ids.reduce((t, id) => t + reports.get(e).get(id).ms, 0);
const median = (e, ids) => { const v = ids.map(id => reports.get(e).get(id).ms).sort((a, b) => a - b); return v[Math.floor(v.length / 2)] ?? 0; };
const count = (e, o) => [...reports.get(e).values()].filter(r => r.outcome === o).length;
const s = x => (x / 1000).toFixed(1);
const row = e => {
  const ids = both(e), d = sum('duckdb', ids) || 1;
  return `| ${e} | ${ids.length} | ${s(sum(e, ids))} s | ${s(d)} s | ${(sum(e, ids) / d).toFixed(2)} | ${median(e, ids)} ms | ${e === 'duckdb' ? '—' : count(e, 'same')} | ${e === 'duckdb' ? '—' : count(e, 'differs')} | ${count(e, 'error')} | ${count(e, 'timeout')} |`;
};
const lines = [
  '### tpcds at scale, by engine (each on the queries it and DuckDB both answered)', '',
  "| engine | queries | time | DuckDB's | × DuckDB | median | same as DuckDB | differs | error | timeout |", '|---|---|---|---|---|---|---|---|---|---|',
  ...engines.map(row), '',
  `#### The slowest ${top} (by the slowest engine's time)`, '',
  `| query | ${engines.join(' | ')} |`, `|---|${engines.map(() => '---').join('|')}|`,
  ...[...D.keys()]
    .map(id => ({ id, t: engines.map(e => reports.get(e).get(id)) }))
    .sort((a, b) => Math.max(...b.t.map(r => r?.ms ?? 0)) - Math.max(...a.t.map(r => r?.ms ?? 0)))
    .slice(0, top)
    .map(({ id, t }) => `| ${id} | ${t.map(r => (r?.ms != null ? `${r.ms}` : r?.outcome ?? '')).join(' | ')} |`), '',
];
// Out of line across engines: on each pair, a query whose time ratio is --bad times the pair's
// median ratio or more, and --bad-ms slower at least, whichever engine is the slower.
{
  const kb = b => (b == null ? '' : (b / 1024).toFixed(1));
  const answered = (e, id) => reports.get(e).get(id)?.ms != null;
  const pairs = [], flagged = new Map();
  for (let i = 0; i < timed.length; i++) for (let j = i + 1; j < timed.length; j++) {
    const [a, b] = [timed[i], timed[j]], A = reports.get(a), B = reports.get(b);
    const ids = [...A.keys()].filter(id => answered(a, id) && answered(b, id));
    if (!ids.length) continue;
    const r = id => Math.max(A.get(id).ms, 1) / Math.max(B.get(id).ms, 1);
    const v = ids.map(r).sort((x, y) => x - y), m = v[Math.floor(v.length / 2)];
    let n = 0;
    for (const id of ids) {
      const x = r(id) / m, slow = x >= 1 ? a : b, fast = x >= 1 ? b : a, out = x >= 1 ? x : 1 / x;
      if (out < badRatio || reports.get(slow).get(id).ms - reports.get(fast).get(id).ms < badMs) continue;
      n++;
      const raw = reports.get(slow).get(id).ms / Math.max(reports.get(fast).get(id).ms, 1);
      const f = flagged.get(id) ?? { out: 0, notes: [] };
      f.out = Math.max(f.out, out);
      f.notes.push(`${slow} vs ${fast}: ${raw.toFixed(1)}× (${out.toFixed(1)}× the median)`);
      flagged.set(id, f);
    }
    pairs.push(`- ${a} / ${b}: ${ids.length} queries, median ratio ${m.toFixed(2)}, out of line ${n}`);
  }
  lines.push(`### Out of line across engines (${badRatio}× the pair's median ratio or more, and ${badMs} ms slower): ${flagged.size}`, '',
    ...pairs, '',
    ...(flagged.size ? [`| query | ${timed.map(e => `${e} ms`).join(' | ')} | ${timed.map(e => `${e} KB`).join(' | ')} | out of line |`,
      `|---|${timed.map(() => '---').join('|')}|${timed.map(() => '---').join('|')}|---|`,
      ...[...flagged].sort((x, y) => y[1].out - x[1].out).map(([id, f]) =>
        `| ${id} | ${timed.map(e => { const r = reports.get(e).get(id); return r?.ms ?? r?.outcome ?? ''; }).join(' | ')} | ${timed.map(e => kb(reports.get(e).get(id)?.bytes)).join(' | ')} | ${f.notes.join('; ')} |`), ''] : []));
}
// The hand-written SQL as the oracle of the answers at scale: where its answer is not DuckDB's.
if (reports.has('hand')) {
  const H = reports.get('hand');
  const differ = [...H].filter(([id, r]) => r.outcome === 'differs' && D.get(id)?.outcome === 'same').map(([id]) => id).sort();
  lines.push(`### Answers against the SQL written by hand: ${count('hand', 'same')} the same, ${differ.length} otherwise`, '',
    ...(differ.length ? ['| query | dax-sql ms | hand ms |', '|---|---|---|', ...differ.map(id => `| ${id} | ${D.get(id).ms ?? ''} | ${H.get(id).ms ?? ''} |`), ''] : []));
}
if (baseFile) {
  const B = new Map(JSON.parse(readFileSync(baseFile, 'utf8')).filter(r => r.ms != null && !r.error && !r.compileError && !r.daxError).map(r => [r.id, r.ms]));
  const ids = [...D.keys()].filter(id => D.get(id).ms != null && B.has(id) && D.get(id).ms >= growsMs);
  const g = id => D.get(id).ms / Math.max(B.get(id), 1);
  const v = ids.map(g).sort((a, b) => a - b), med = v.length ? v[Math.floor(v.length / 2)] : 0;
  const far = ids.filter(id => g(id) >= grows).sort((a, b) => g(b) - g(a));
  lines.push(`### Time against ten times less data: ${ids.length} queries of ${growsMs} ms or more`, '',
    `Each query's time at this scale factor over its time at a tenth of it (about 10 for a sound query): median ${med.toFixed(1)}; ${grows} or more: ${far.length}.`, '',
    ...(far.length ? ['| query | ms | ms at a tenth | × |', '|---|---|---|---|', ...far.slice(0, 40).map(id => `| ${id} | ${D.get(id).ms} | ${B.get(id)} | ${g(id).toFixed(1)} |`), ''] : []));
}
const text = lines.join('\n');
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);

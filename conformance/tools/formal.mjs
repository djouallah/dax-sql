// The optimizer held to the plan's meaning (formal/): each query's plan as lowered and after every
// pass, evaluated by the Lean semantics of the plan (formal/Formal/Eval.lean) over tiny tables made
// for the model, must give the same rows. A pass that changes them is named, with the tables shrunk
// to the fewest rows that still show it.
//   - Tables: every table 0 to 5 rows, its values few (NULL, 0, '', duplicates, and the constants
//     the query's plan compares with), a key column unique, a relationship's many side its one
//     side's keys, an orphan or NULL. The first instance has every table empty.
//   - DAX's operators and functions before `standard` (and any function the plan does not define)
//     are uninterpreted: a function of their name and arguments, made up anew for each instance. A
//     pass that does not rewrite them keeps the answer whatever they mean. `standard` gives them
//     their meaning, so it is the one pass not compared; every other is, and the two pipelines'
//     plans after it (optimized, unnested) with each other.
//   - An answer the plan leaves open (ROW_NUMBER among ties, a limit inside ties) is not compared.
//   - --duckdb: on DuckDB over the same tables, compile's SQL and planSql's of each pipeline give
//     the same rows (agree.mjs's check, on tables made to break a plan); and the optimized plan's
//     SQL gives the plan's answer (a plan with nothing uninterpreted): plan-sql.js held to the plan.
//   - --mutants: the optimized plan broken on purpose, to show the comparison tells it apart.
//   node conformance/tools/formal.mjs [--models a,b] [--every 1] [--instances 4] [--seed 1]
//     [--max-queries N] [--duckdb] [--mutants] [--report file] [--out dir] [--lean formal/.lake/build/bin/planeval]
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadQueries, readBim, modelDir } from './suite.mjs';
import { engine, value } from '../engines/dax-sql/db.mjs';
import { sameRows, ordered } from './rows.mjs';

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : d; };
const REPO = join(ROOT, '..');
const EVERY = Number(opt('every', 1)), INSTANCES = Number(opt('instances', 4)), SEED = Number(opt('seed', 1));
const MAX = Number(opt('max-queries', Infinity));
const LEAN = opt('lean', join(REPO, 'formal', '.lake', 'build', 'bin', process.platform === 'win32' ? 'planeval.exe' : 'planeval'));
const ORACLE_USER = 'oracle@dax-sql.invalid';
const PIPELINES = { optimized: { optimize: true }, unnested: { unnest: true } };

const src = f => new URL(`../../${f}`, import.meta.url);
const { createCompiler } = await import(src('src/index.js'));
const { tracePasses } = await import(src('src/check.js'));
const { STRICT } = await import(src('src/passes/outer.js'));
const { BLANK_OVER_NONE, OVER_NONE } = await import(src('src/passes/decorrelate.js'));
// An aggregate's value over no rows, as the plan holds it (passes/decorrelate.js): a blank, another
// constant, or (none) its own.
const overNone = fn => (BLANK_OVER_NONE.has(fn) ? { k: 'lit', v: null, t: 'blank' }
  : OVER_NONE[fn] ? { k: 'lit', ...(({ v, t }) => ({ v, t }))(OVER_NONE[fn]({ k: 'lit', v: null, t: 'blank' }).a[1]) } : null);
const { tmslToModel } = await import(src('formats/tmsl.js'));

// --- the plan as JSON (formal/Formal/Eval.lean reads it) ------------------------------------------

const dateTime = v => (/^\d{4}-\d\d-\d\d$/.test(v) ? `${v} 00:00:00` : v.replace('T', ' ').slice(0, 19));
export function planJson(root) {
  const defAt = new Map((root.defs ?? []).map((d, i) => [d, i]));
  const ids = cs => cs.map(c => c.id);
  const lit = (v, t) => {
    if (typeof v === 'bigint') v = String(v);
    else if (v instanceof Date) v = v.toISOString();
    if (t === 'datetime' && typeof v === 'string') v = dateTime(v);
    return { k: 'lit', v: v ?? null, t: t ?? '' };
  };
  const S = x => {
    if (x == null) return lit(null, 'blank');
    switch (x.k) {
      case 'lit': return lit(x.v, x.t);
      case 'ref': return { k: 'ref', c: x.col.id };
      case 'pop': return { k: 'pop', op: x.op, a: (x.a ?? []).map(S), t: x.t ?? '', nn: !!x.nn, name: x.name ?? '', to: x.to ?? '', argc: x.argc ?? 0, strict: x.op === 'call' && STRICT.has(x.name) };
      case 'op': return { k: 'op', op: x.op, a: (x.a ?? []).map(S), t: x.t ?? '', nn: !!x.nn };
      case 'fn': return { k: 'fn', name: x.name, a: (x.a ?? []).map(S), t: x.t ?? '', nn: !!x.nn, strict: !!x.strict };
      case 'case': return { k: 'case', w: (x.w ?? []).map(([c, v]) => [S(c), S(v)]), e: S(x.e), t: x.t ?? '' };
      case 'exists': return { k: 'exists', rel: R(x.rel) };
      default: return { k: `unmodeled ${x.k}` };
    }
  };
  const T = o => ({ e: S(o.expr), desc: !!o.desc, mode: o.mode ?? 'dax', blanks: o.blanks ?? '', t: o.t ?? o.expr?.t ?? '' });
  const memo = new Map();
  const R = r => {
    if (memo.has(r)) return memo.get(r);
    const cols = ids(r.cols);
    let j;
    switch (r.k) {
      case 'scan': j = { k: 'scan', table: r.table.name, src: r.cols.map(c => c.lineage?.source ?? c.name), cols }; break;
      case 'values': j = { k: 'values', rows: r.rows.map(row => row.map(S)), cols, types: r.cols.map(c => c.t ?? '') }; break;
      case 'select': j = { k: 'select', src: R(r.src), pred: S(r.pred), cols }; break;
      case 'project': j = { k: 'project', src: R(r.src), items: r.items.map(i => ({ c: i.col.id, e: S(i.expr) })), cols }; break;
      case 'distinct': j = { k: 'distinct', src: R(r.src), cols }; break;
      case 'aggregate': j = { k: 'aggregate', src: R(r.src), keys: r.keys.map(k => ({ c: k.col.id, e: S(k.expr) })),
        aggs: r.aggs.map(a => ({ c: a.col.id, fn: a.fn, arg: a.arg ? S(a.arg) : null, t: a.extra?.t ?? a.col.t ?? '',
          delim: a.extra?.delim ? S(a.extra.delim) : null, order: (a.extra?.order ?? []).map(T), none: overNone(a.fn) })), cols }; break;
      case 'join': j = { k: 'join', kind: r.kind, left: R(r.left), right: R(r.right), on: r.on ? S(r.on) : null, cols }; break;
      case 'apply': j = { k: 'apply', outer: !!r.outer, left: R(r.left), right: R(r.right), cols }; break;
      case 'union': j = { k: 'union', srcs: r.srcs.map(R), picks: r.picks.map(ids), cols, types: r.cols.map(c => c.t ?? '') }; break;
      case 'window': j = { k: 'window', src: R(r.src), part: r.part.map(S), fns: r.fns.map(f => ({ c: f.col.id, fn: f.fn, a: (f.a ?? []).map(S), order: (f.order ?? []).map(T) })), cols }; break;
      case 'series': j = { k: 'series', src: r.src ? R(r.src) : null, start: S(r.start), end: S(r.end), step: S(r.step), t: r.t ?? '', cols }; break;
      case 'shared': j = { k: 'shared', def: defAt.get(r.def), picks: ids(r.picks), cols }; break;
      default: j = { k: `unmodeled ${r.k}`, cols };
    }
    memo.set(r, j);
    return j;
  };
  const limit = root.limit ? { n: root.limit.n ?? null, offset: root.limit.offset ?? 0 } : null;
  return JSON.stringify({ k: 'output', src: R(root.src), items: root.items.map(i => ({ name: i.name ?? '', e: S(i.expr) })),
    order: (root.order ?? []).map(T), limit, defs: (root.defs ?? []).map(d => R(d.rel)) });
}

// --- tiny tables -----------------------------------------------------------------------------------

function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const DOMAIN = {
  int: [0, 1, 2, -1, 3], double: [0, 0.5, 1.5, 2, -1], decimal: [0, 0.5, 1.5, 2, -1], bool: [true, false],
  string: ['', 'a', 'b', 'c'], datetime: ['2020-01-01 00:00:00', '2020-01-02 00:00:00', '2021-03-01 00:00:00', '1999-12-31 00:00:00'],
  variant: ['a', 'b', ''],
};
// A model's tables `count` times: [{ seed, tables: { name: { cols, rows } } }].
export function instances(model, count, seed, extra = {}) {
  const out = [];
  const lc = s => String(s).toLowerCase();
  const stored = t => t.columns.filter(c => !c.dax);
  for (let n = 0; n < count; n++) {
    const rand = rng(seed * 7919 + n * 104729 + 1), pick = xs => xs[Math.floor(rand() * xs.length)];
    const tables = {};
    for (const t of model.tables) {
      if (t.dax != null || t.calculationGroup) continue;
      const cols = stored(t), size = n === 0 ? 0 : pick([0, 1, 2, 3, 3, 4, 4, 5]);
      // (A text column holds one spelling of a text, as a model column does: "A" or "a".)
      const domain = c => {
        const all = [...(extra[c.type] ?? []), ...(DOMAIN[c.type] ?? DOMAIN.variant)], seen = new Set();
        return all.filter(v => { const k = typeof v === 'string' ? v.toUpperCase() : JSON.stringify(v); return !seen.has(k) && seen.add(k); });
      };
      const rows = Array.from({ length: size }, () => cols.map(c => {
        const d = domain(c);
        return c.nullable !== false && !c.key && rand() < 0.2 ? null : pick(d);
      }));
      // A key column: unique and never NULL.
      cols.forEach((c, i) => {
        if (!c.key) return;
        const d = [...new Set(domain(c))].sort(() => rand() - 0.5);
        rows.splice(d.length);
        rows.forEach((row, j) => { row[i] = d[j]; });
      });
      tables[t.name] = { cols: cols.map(c => c.source ?? c.name), names: cols.map(c => lc(c.name)), types: cols.map(c => c.type), rows };
    }
    // A relationship's one side unique, its many side the one side's keys, an orphan, or NULL.
    const col = (t, c) => tables[t]?.names.indexOf(lc(c)) ?? -1;
    for (const r of model.relationships ?? []) {
      const one = tables[r.to.table], many = tables[r.from.table];
      if (!one || !many) continue;
      const oi = col(r.to.table, r.to.column), mi = col(r.from.table, r.from.column);
      if (oi < 0 || mi < 0) continue;
      const seen = new Set();
      one.rows = one.rows.filter(row => { const k = JSON.stringify(row[oi]); if (seen.has(k)) return false; seen.add(k); return true; });
      if ((r.fromCardinality ?? 'many') === 'one') continue;
      const keys = one.rows.map(row => row[oi]).filter(v => v != null);
      const d = [...new Set([...(extra[many.types[mi]] ?? []), ...(DOMAIN[many.types[mi]] ?? DOMAIN.variant)])]
        .filter((v, k, all) => typeof v !== 'string' || all.findIndex(w => typeof w === 'string' && w.toUpperCase() === v.toUpperCase()) === k);
      for (const row of many.rows) {
        const x = rand();
        row[mi] = keys.length && x < 0.7 ? pick(keys) : x < 0.85 ? pick(d) : null;
      }
    }
    for (const t of Object.values(tables)) { delete t.types; delete t.names; }
    out.push({ seed: `${seed}-${n}`, tables });
  }
  return out;
}

// The constants a plan compares with, by type (a query's dates, codes, thresholds): values for its
// tables, so its filters keep some rows and drop others.
export function constants(planText) {
  const out = { int: new Set(), double: new Set(), decimal: new Set(), string: new Set(), datetime: new Set() };
  const walk = x => {
    if (!x || typeof x !== 'object') return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.k === 'lit' && x.v != null) {
      if (x.t === 'datetime' && typeof x.v === 'string') out.datetime.add(x.v);
      else if (x.t === 'string' && typeof x.v === 'string' && x.v.length <= 40) out.string.add(x.v);
      // (Numbers a model column holds: DECIMAL(18,4), BIGINT.)
      else if ((x.t === 'int' || x.t === 'double' || x.t === 'decimal') && typeof x.v === 'number' && Math.abs(x.v) < 1e12) {
        out.int.add(Math.round(x.v)); out.double.add(x.v); out.decimal.add(Math.round(x.v * 1e4) / 1e4);
      }
    }
    for (const v of Object.values(x)) walk(v);
  };
  walk(JSON.parse(planText));
  // A few of each, the same few each run.
  return Object.fromEntries(Object.entries(out).map(([t, vs]) => [t, [...vs].sort().slice(0, 8)]));
}

// --- the evaluator, a process of formal/ ------------------------------------------------------------

function evaluator() {
  // (A .mjs: a stand-in run by node, to try this script without Lean.)
  const child = LEAN.endsWith('.mjs') ? spawn(process.execPath, [LEAN], { stdio: ['pipe', 'pipe', 'inherit'] })
    : spawn(LEAN, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  child.on('error', err => { console.error(`formal: the evaluator (${LEAN}): ${err.message}`); process.exit(2); });
  const waiting = [];
  createInterface({ input: child.stdout }).on('line', line => waiting.shift()?.(JSON.parse(line)));
  child.on('exit', code => { for (const w of waiting.splice(0)) w({ error: `UNMODELED: the evaluator exited (${code})` }); });
  const ask = obj => new Promise(res => { waiting.push(res); child.stdin.write(`${JSON.stringify(obj)}\n`); });
  return {
    data: (id, tables) => ask({ data: id, tables }),
    // A plan (its JSON text) over an instance.
    run: (plan, data, seed) => new Promise(res => { waiting.push(res); child.stdin.write(`{"job":1,"data":${JSON.stringify(data)},"seed":${JSON.stringify(seed)},"plan":${plan}}\n`); }),
    close: () => new Promise(res => { child.on('exit', res); child.stdin.end(); }),
  };
}

// --- comparing answers -------------------------------------------------------------------------------

const open = r => r.error && /NONDET|UNMODELED/.test(r.error);
const bag = rows => rows.map(r => JSON.stringify(r)).sort().join('\n');
function same(a, b) {
  if (open(a) || open(b)) return null;
  if (a.error || b.error) return !!a.error === !!b.error;
  const x = a.ok, y = b.ok;
  if (!x.ordered) return bag(x.rows) === bag(y.rows);
  // Ordered: the same runs of equal sort keys, each the same rows in any order.
  const runs = r => { const out = []; r.rows.forEach((row, i) => { const k = JSON.stringify(r.keys[i]); if (!out.length || out.at(-1).k !== k) out.push({ k, rows: [] }); out.at(-1).rows.push(row); }); return out; };
  const p = runs(x), q = runs(y);
  return p.length === q.length && p.every((r, i) => r.k === q[i].k && bag(r.rows) === bag(q[i].rows));
}
const show = r => (r.error ? `error: ${r.error}` : JSON.stringify(r.ok.rows).slice(0, 400));

// --- the run -----------------------------------------------------------------------------------------

const ev = evaluator();
const MODELS = opt('models', null)?.split(',');
const queries = loadQueries().filter(q => !MODELS || MODELS.includes(q.model));
const tally = { queries: 0, plans: 0, compared: 0, open: 0, mismatches: 0 };
const MUTANTS = args.includes('--mutants'), killed = new Map();
// --duckdb: the optimized plan's SQL (planSql) run on DuckDB over the same tables, its rows the
// plan's (where the plan has nothing uninterpreted: no function the evaluator makes up).
const DUCKDB = args.includes('--duckdb');
const duck = { compared: 0, skipped: 0, failures: [] };
const agreeing = { compared: 0, failures: [] };
// Two of DuckDB's answers the same: rows (as the suite compares them), or both an error.
const agrees = (a, b, dax) => (a.error || b.error ? !!a.error === !!b.error : sameRows(a.rows, b.rows, ordered(dax)));
const showDuck = r => (r.error ? `error: ${r.error}` : JSON.stringify(r.rows).slice(0, 400));
const PLAIN_AGGS = new Set(['count_star', 'count_values', 'count_distinct', 'sum', 'avg', 'min', 'max', 'single', 'onlyone']);
const PLAIN_POPS = new Set(['and', 'or', 'not', 'eq', 'ne', 'key', 'lt', 'le', 'gt', 'ge', 'isnull', 'notnull', 'in', 'add', 'sub', 'mul', 'div', 'neg', 'coalesce', 'nullif', 'true', 'false']);
const NUM = new Set(['int', 'double', 'decimal', 'currency']);
// The standard functions the evaluator gives their meaning (Eval.lean: callKnown).
const KNOWN_CALLS = new Set(['error', 'abs', 'floor', 'length', 'least', 'date_trunc_day', 'date_trunc_year', 'add_days', 'date_diff_day']);
// Text of more than letters, digits and spaces: its place in Power BI's order is not modeled
// (Value.lean), so a plan that holds one and compares text by order is not held to DuckDB's.
const UNORDERED_TEXT = /[^A-Za-z0-9 ]/;
const ORDER_POPS = new Set(['lt', 'le', 'gt', 'ge']);
function interpreted(text) {
  let ok = true, textOrder = false, unordered = false;
  const walk = x => {
    if (!ok || !x || typeof x !== 'object') return;
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (x.k === 'lit' && x.t === 'string' && UNORDERED_TEXT.test(x.v ?? '')) unordered = true;
    if (x.k === 'pop' && ORDER_POPS.has(x.op) && x.a.some(y => y.t === 'string')) textOrder = true;
    if (x.k === 'op' || x.k === 'fn' || (typeof x.k === 'string' && x.k.startsWith('unmodeled'))) ok = false;
    else if (x.k === 'pop' && !PLAIN_POPS.has(x.op)
      && !(x.op === 'call' && KNOWN_CALLS.has(x.name))
      && !(x.op === 'cast' && (x.to === x.a?.[0]?.t || (NUM.has(x.to) && NUM.has(x.a?.[0]?.t))))
      && !(x.op === 'concat' && x.a.every(y => y.t === 'string'))) ok = false;
    else if (x.k === 'aggregate' && x.aggs.some(a => !PLAIN_AGGS.has(a.fn))) ok = false;
    for (const v of Object.values(x)) walk(v);
  };
  walk(JSON.parse(text));
  return ok && !(textOrder && unordered);
}
// A DuckDB value as the evaluator writes it (Value.lean: canon).
const canonOf = v => {
  v = value(v);
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean') return String(v);
  if (typeof v === 'number') { const r = Math.round(v * 1e6) / 1e6; return Number.isInteger(r) ? String(r) : r.toFixed(6); }
  if (v === 'NaN' || v === 'Infinity' || v === '-Infinity') return v;
  const s = String(v);
  return `'${/^\d{4}-\d\d-\d\d$/.test(s) ? `${s} 00:00:00` : s}'`;
};
// DuckDB's rows against the evaluator's answer: the same rows, in its runs of equal sort keys.
function sameAsLean(lean, rows) {
  // (A whole number past 2^53 as a double on both sides: DuckDB's BIGINT is read as one, -2^63
  // as -9223372036854776000, the evaluator's exactly.)
  const wide = v => (typeof v === 'string' && /^-?\d{16,}$/.test(v) ? String(Number(v)) : v);
  const x = { ...lean.ok, rows: lean.ok.rows.map(r => r.map(wide)) }, got = rows.map(r => r.map(canonOf).map(wide));
  if (got.length !== x.rows.length) return false;
  // (Ordered by text of more than letters, digits and spaces: in Power BI's order, which the
  // evaluator does not model; the rows in any order.)
  if (!x.ordered || x.keys.flat().some(k => /^'.*'$/.test(k) && UNORDERED_TEXT.test(k.slice(1, -1)))) return bag(got) === bag(x.rows);
  let i = 0;
  while (i < x.rows.length) {
    let j = i + 1;
    while (j < x.rows.length && JSON.stringify(x.keys[j]) === JSON.stringify(x.keys[i])) j++;
    if (bag(got.slice(i, j)) !== bag(x.rows.slice(i, j))) return false;
    i = j;
  }
  return true;
}
// What the optimized plans answered, by model: some rows, none, an error (its first words).
const answers = new Map();
const answered = (model, r) => {
  if (!answers.has(model)) answers.set(model, { rows: 0, empty: 0, errors: new Map() });
  const a = answers.get(model);
  if (r.error) { const k = r.error.split(/[:(]/)[0].slice(0, 40) + (r.error.includes(':') ? ': ' + r.error.split(':')[1].trim().split(' ').slice(0, 4).join(' ') : ''); a.errors.set(k, (a.errors.get(k) ?? 0) + 1); }
  else if (r.ok.rows.length) a.rows++; else a.empty++;
};
// A plan (its JSON) broken one way at its first place that can be: [[kind, plan JSON]].
function mutants(text) {
  const out = [];
  const first = (x, test) => {
    if (!x || typeof x !== 'object') return null;
    if (!Array.isArray(x) && test(x)) return x;
    for (const v of Object.values(x)) { const f = first(v, test); if (f) return f; }
    return null;
  };
  const kinds = {
    'a left join made inner': x => x.k === 'join' && x.kind === 'left' && (x.kind = 'inner', true),
    'a σ dropped': x => x.k === 'select' && (Object.assign(x, x.src), true),
    'a δ dropped': x => x.k === 'distinct' && (Object.assign(x, x.src), true),
    '≡ made =': x => x.k === 'pop' && x.op === 'key' && (x.op = 'eq', true),
  };
  for (const [kind, f] of Object.entries(kinds)) {
    const j = JSON.parse(text);
    if (first(j, f)) out.push([kind, JSON.stringify(j)]);
  }
  return out;
}
const failures = [];
const byModel = new Map();
for (const q of queries) { if (!byModel.has(q.model)) byModel.set(q.model, []); byModel.get(q.model).push(q); }

for (const [model, qs] of byModel) {
  const plain = tmslToModel(readBim(model));
  const bim = readBim(model);
  const db = DUCKDB ? await (await engine(REPO)).database(join(modelDir(model), 'model.bim'), join(modelDir(model), 'data')) : null;
  // An instance's tables into DuckDB, in place of the model's rows (each table its entity, its
  // columns their source names).
  const load = async tables => {
    const q = s => `"${String(s).replace(/"/g, '""')}"`;
    const lit = v => (v === null ? 'NULL' : typeof v === 'string' ? (/^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/.test(v) ? `TIMESTAMP '${v}'` : `'${v.replace(/'/g, "''")}'`) : String(v));
    for (const t of bim.model.tables) {
      const entity = t.partitions?.[0]?.source?.entityName;
      const tab = tables[t.name];
      if (!entity || !tab) continue;
      await db.con.run(`DELETE FROM ${q(entity)}`);
      if (tab.rows.length) await db.con.run(`INSERT INTO ${q(entity)} (${tab.cols.map(q).join(', ')}) VALUES ${tab.rows.map(r => `(${r.map(lit).join(', ')})`).join(', ')}`);
    }
  };
  // The columns DuckDB holds as dates (the model's data has no times there): an instance's values
  // of them at midnight, as DuckDB would store them, for the evaluator too (a constant of the plan,
  // dt"2024-01-01 12:00:00", is no value such a column can hold).
  const dateCols = new Set();
  if (db) for (const [t, c] of (await db.con.runAndReadAll("SELECT table_name, column_name FROM information_schema.columns WHERE data_type = 'DATE'")).getRowsJS()) dateCols.add(`${t}|${c}`.toLowerCase());
  const asStored = inst => {
    for (const t of bim.model.tables) {
      const entity = t.partitions?.[0]?.source?.entityName, tab = inst.tables[t.name];
      if (!entity || !tab) continue;
      tab.cols.forEach((c, i) => {
        if (!dateCols.has(`${entity}|${c}`.toLowerCase())) return;
        for (const row of tab.rows) if (typeof row[i] === 'string') row[i] = `${row[i].slice(0, 10)} 00:00:00`;
      });
    }
    return inst;
  };
  // A model none of whose columns DuckDB holds with times: the plan's datetime constants as dates
  // (a key column of dates stays unique).
  let timed = true;
  if (db) timed = (await db.con.runAndReadAll("SELECT count(*) FROM information_schema.columns WHERE data_type LIKE 'TIMESTAMP%'")).getRowsJS()[0][0] > 0n;
  const atMidnight = cs => (timed ? cs : { ...cs, datetime: [...new Set(cs.datetime.map(v => `${v.slice(0, 10)} 00:00:00`))] });
  const runSql = async sql => { try { return { rows: (await db.con.runAndReadAll(sql)).getRowsJS().map(r => r.map(value)) }; } catch (err) { return { error: err.message.split('\n')[0] }; } };
  const compilers = new Map();
  const compiler = roles => {
    const k = roles?.join(',') ?? '';
    if (!compilers.has(k)) compilers.set(k, createCompiler(plain, { dialect: 'duckdb', columnNames: 'dax', user: ORACLE_USER, ...(roles ? { roles } : {}) }));
    return compilers.get(k);
  };
  for (const [n, q] of qs.entries()) {
    if (n % EVERY || tally.queries >= MAX) continue;
    tally.queries++;
    // Each pipeline's steps: [[stage, plan JSON]], its last run (a calculated table's own pipeline
    // may run inside).
    const steps = {};
    for (const [name, o] of Object.entries(PIPELINES)) {
      const trace = [];
      tracePasses((stage, p) => { if (stage === 'as lowered') trace.length = 0; try { trace.push([stage, planJson(p)]); } catch (err) { trace.push([stage, null]); } });
      try { compiler(q.roles).plan(q.dax, o); steps[name] = trace.slice(); } catch { /* not compiled: not this check's */ }
      tracePasses(null);
    }
    // Its SQL each way (a way that does not compile is not this check's: agree.mjs's).
    const sqls = DUCKDB ? Object.fromEntries(Object.entries({ compile: () => compiler(q.roles).compile(q.dax).sql,
      optimized: () => compiler(q.roles).planSql(q.dax, { optimize: true }).sql,
      unnested: () => compiler(q.roles).planSql(q.dax, { unnest: true }).sql }).map(([k, f]) => { try { return [k, { sql: f() }]; } catch { return [k, {}]; } })) : null;
    // Tables for this query: the model's, its values those of the type and the plan's constants.
    const lowered = Object.values(steps)[0]?.[0]?.[1];
    const insts = instances(plain, INSTANCES, SEED + n, lowered ? atMidnight(constants(lowered)) : {}).map(asStored);
    for (const [i, inst] of insts.entries()) {
      const data = `q#${i}`, cache = new Map();
      await ev.data(data, inst.tables);
      const run = async plan => { if (!cache.has(plan)) { tally.plans++; cache.set(plan, await ev.run(plan, data, inst.seed)); } return cache.get(plan); };
      const mismatch = async (pipeline, pass, a, b, ra, rb) => {
        tally.mismatches++;
        const tables = await shrink(a, b, inst);
        failures.push({ model, query: `${q.family}/${q.id}`, pipeline, pass, instance: i, tables, before: show(ra), after: show(rb), planBefore: a, planAfter: b });
      };
      const finals = [];
      for (const [pipeline, trace] of Object.entries(steps)) {
        let prev = null;
        for (const [stage, plan] of trace) {
          if (plan == null) { prev = null; continue; }
          const r = await run(plan);
          if (prev && stage !== 'standard') {
            const s = same(prev.r, r);
            if (s === null) tally.open++;
            else { tally.compared++; if (!s) { await mismatch(pipeline, stage, prev.plan, plan, prev.r, r); break; } }
          }
          prev = { plan, r };
        }
        if (prev && trace.at(-1)?.[1] === prev.plan) finals.push({ pipeline, plan: prev.plan, r: prev.r });
      }
      for (const f of finals.slice(1)) {
        const s = same(finals[0].r, f.r);
        if (s === null) tally.open++;
        else { tally.compared++; if (!s) await mismatch(`${finals[0].pipeline} vs ${f.pipeline}`, 'the pipelines', finals[0].plan, f.plan, finals[0].r, f.r); }
      }
      if (finals.length) answered(model, finals[0].r);
      // On DuckDB over the same tables: compile's SQL, and planSql's of each pipeline, the same
      // rows (agree.mjs, on tables made to break a plan); and the optimized plan's SQL against the
      // plan's answer, where the plan has nothing uninterpreted.
      if (DUCKDB && sqls) {
        // (Tables DuckDB does not take, a value too large for its column: not compared.)
        if (!await load(inst.tables).then(() => true, () => false)) duck.skipped++;
        else {
          const got = {};
          for (const [k, v] of Object.entries(sqls)) if (v.sql) got[k] = await runSql(v.sql);
          for (const k of ['optimized', 'unnested']) {
            if (!got.compile || !got[k]) continue;
            agreeing.compared++;
            if (agrees(got.compile, got[k], q.dax)) continue;
            const tables = await shrinkTables(inst.tables, async t => {
              if (!await load(t).then(() => true, () => false)) return false;
              return !agrees(await runSql(sqls.compile.sql), await runSql(sqls[k].sql), q.dax);
            });
            agreeing.failures.push({ model, query: `${q.family}/${q.id}`, plan: k, instance: i, tables,
              compile: showDuck(got.compile), other: showDuck(got[k]) });
            await load(inst.tables);
          }
          const lean = finals[0]?.pipeline === 'optimized' ? finals[0].r : null;
          if (!lean || open(lean) || !interpreted(finals[0].plan) || !got.optimized) duck.skipped++;
          else {
            duck.compared++;
            const r = got.optimized;
            const ok = r.error ? !!lean.error : !lean.error && sameAsLean(lean, r.rows);
            if (!ok) duck.failures.push({ model, query: `${q.family}/${q.id}`, instance: i, tables: inst.tables,
              plan: lean.error ? `error: ${lean.error}` : JSON.stringify(lean.ok.rows).slice(0, 400),
              duckdb: r.error ? `error: ${r.error}` : JSON.stringify(r.rows.map(row => row.map(canonOf))).slice(0, 400) });
          }
        }
      }
      // The check checked: the optimized plan broken as a wrong pass would break it, which some
      // instance must tell from the plan.
      if (MUTANTS && finals.length) {
        for (const [kind, plan] of mutants(finals[0].plan)) {
          const key = `${model}|${q.family}/${q.id}|${kind}`;
          if (!killed.has(key)) killed.set(key, false);
          if (!killed.get(key) && same(finals[0].r, await run(plan)) === false) killed.set(key, true);
        }
      }
    }
  }
}
await ev.close();

// The fewest rows that still show a difference: each row taken out while `differs` still holds.
async function shrinkTables(start, differs) {
  let tables = structuredClone(start);
  for (const name of Object.keys(tables)) {
    for (let i = tables[name].rows.length - 1; i >= 0; i--) {
      const t = structuredClone(tables);
      t[name].rows.splice(i, 1);
      if (await differs(t)) tables = t;
    }
  }
  return Object.fromEntries(Object.entries(tables).filter(([, t]) => t.rows.length));
}
// Two plans' answers on the evaluator.
function shrink(a, b, inst) {
  return shrinkTables(inst.tables, async t => {
    await ev.data('shrink', t);
    return same(await ev.run(a, 'shrink', inst.seed), await ev.run(b, 'shrink', inst.seed)) === false;
  });
}

const summary = [
  `### The plan's passes against its Lean semantics (formal.mjs, seed ${SEED})`, '',
  `${tally.queries} queries (every ${EVERY}${MODELS ? ` of ${MODELS.join(', ')}` : ''}), ${INSTANCES} instances of tiny tables: ${tally.plans} plans evaluated, ${tally.compared} pairs compared, ${tally.open} left open (ties, not modeled). ${tally.mismatches} mismatch${tally.mismatches === 1 ? '' : 'es'}.`, '',
  ...(MUTANTS ? [`Mutants (the optimized plan broken on purpose): ${[...killed.values()].filter(Boolean).length} of ${killed.size} told apart. ${Object.entries([...killed].reduce((m, [k, v]) => { const kind = k.split('|')[2]; m[kind] ??= [0, 0]; m[kind][1]++; if (v) m[kind][0]++; return m; }, {})).map(([k, [a, n]]) => `${k}: ${a}/${n}`).join('; ')}.`, ''] : []),
  ...(DUCKDB ? [`DuckDB on the same tables, compile's SQL against planSql's (optimized, unnested): ${agreeing.compared} compared; ${agreeing.failures.length} differ.`, '',
    ...agreeing.failures.slice(0, 30).map(f => `- ${f.model} ${f.query}: **${f.plan}**, instance ${f.instance}, ${Object.values(f.tables).reduce((n, t) => n + t.rows.length, 0)} rows\n  compile: \`${f.compile.slice(0, 200)}\`\n  ${f.plan}: \`${f.other.slice(0, 200)}\``), ''] : []),
  ...(DUCKDB ? [`DuckDB (planSql over the same tables) against the plan's answer: ${duck.compared} compared, ${duck.skipped} not (a function the evaluator makes up, or an answer left open); ${duck.failures.length} differ.`, '',
    ...duck.failures.slice(0, 30).map(f => `- ${f.model} ${f.query}, instance ${f.instance}
  plan: \`${f.plan.slice(0, 200)}\`
  DuckDB: \`${f.duckdb.slice(0, 200)}\``), ''] : []),
  ...[...answers].map(([m, a]) => `- ${m}: ${a.rows} answers with rows, ${a.empty} empty, ${[...a.errors.values()].reduce((x, y) => x + y, 0)} errors${a.errors.size ? ` (${[...a.errors].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, n]) => `${n} ${k}`).join('; ')})` : ''}`), '',
  ...failures.slice(0, 40).map(f => `- ${f.model} ${f.query}: **${f.pass}** (${f.pipeline}), instance ${f.instance}\n  before: \`${f.before.slice(0, 200)}\`\n  after: \`${f.after.slice(0, 200)}\``),
].join('\n');
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + '\n');
if (opt('report')) writeFileSync(opt('report'), JSON.stringify({ seed: SEED, tally, failures: failures.map(({ planBefore, planAfter, ...f }) => f), duckdb: duck.failures, agree: agreeing.failures, survivors: [...killed].filter(([, v]) => !v).map(([k]) => k) }, null, 1));
if (opt('out')) {
  mkdirSync(opt('out'), { recursive: true });
  failures.forEach((f, i) => writeFileSync(join(opt('out'), `${f.model}-${f.query.replace(/\//g, '-')}-${i}.json`),
    JSON.stringify({ ...f, planBefore: JSON.parse(f.planBefore), planAfter: JSON.parse(f.planAfter) }, null, 1)));
}
process.exit(failures.length || duck.failures.length || agreeing.failures.length ? 1 : 0);

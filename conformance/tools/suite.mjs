// The suite as files: models/<model>/ (model.bim, data/<Table>.csv), queries/<model>/<family>/<id>.dax,
// golden/<model>/<family>.json. Shared by the runner and the oracle's export.
//
// A query file is DAX (<id>.dax), or a SELECT over the model (<id>.sql, the SQL front end: dax-sql
// runs the SELECT, the oracle the DAX query it stands for), with optional header comments
// (-- in a .sql):
//   // note: what the query tests
//   // roles: France, Bikes
// A query's hash covers what its golden depends on: its text and roles, its model's structure
// and data, and the model's measures it reaches. A golden with another hash is stale.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { parseAnswer } from './answers.mjs';

export const ROOT = fileURLToPath(new URL('..', import.meta.url));
const sha = s => createHash('sha1').update(s).digest('hex');
const dirs = p => (existsSync(p) ? readdirSync(p, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name).sort() : []);

export const modelDir = model => join(ROOT, 'models', model);
export const readBim = model => JSON.parse(readFileSync(join(modelDir(model), 'model.bim'), 'utf8'));

function modelInfo(model) {
  const bim = readBim(model);
  const measures = new Map(), groups = [];
  for (const t of bim.model.tables) for (const m of t.measures ?? []) measures.set(m.name.toLowerCase(), m.expression);
  // A calculation group's items rewrite the measures of any query that names its table or a column of it.
  for (const t of bim.model.tables) {
    if (!t.calculationGroup) continue;
    const names = [t.name, ...(t.columns ?? []).map(c => c.name)].map(n => n.toLowerCase());
    const items = (t.calculationGroup.calculationItems ?? []).map(i => `${i.name}=${[i.expression].flat().join(' ')}`);
    groups.push({ names, items });
  }
  const dataDir = join(modelDir(model), 'data');
  const data = readdirSync(dataDir).sort().map(f => f + readFileSync(join(dataDir, f), 'utf8')).join('\n');
  const tables = bim.model.tables.map(t => ({ ...t, measures: undefined }));
  const structure = sha(JSON.stringify({ ...bim, model: { ...bim.model, tables } }) + data);
  return { measures, groups, structure };
}

// The measures a text names, and those they name, as [name, expression].
function closure(measures, text, groups = []) {
  const seen = new Map(), todo = [text], used = new Set();
  const esc = n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  while (todo.length) {
    const t = todo.pop(), low = t.toLowerCase();
    for (const g of groups) {
      if (used.has(g) || !g.names.some(n => new RegExp(`(^|[^a-z0-9_])${esc(n)}($|[^a-z0-9_])`).test(low))) continue;
      used.add(g);
      for (const item of g.items) { seen.set(`calc item ${item.split('=')[0].toLowerCase()}`, item); todo.push(item); }
    }
    for (const [, name] of t.matchAll(/\[([^\]]+)\]/g)) {
      const key = name.toLowerCase(), expr = measures.get(key);
      if (expr != null && !seen.has(key)) { seen.set(key, expr); todo.push(expr); }
    }
  }
  return [...seen].sort(([a], [b]) => (a < b ? -1 : 1));
}

export function parseQuery(text) {
  const header = {};
  for (const line of text.split('\n')) {
    const m = /^\s*(?:\/\/|--)\s*(note|roles|expect)\s*:\s*(.*?)\s*$/i.exec(line);
    if (m) header[m[1].toLowerCase()] = m[2];
    else if (line.trim() && !/^\s*(?:\/\/|--)/.test(line)) break;
  }
  const roles = header.roles ? header.roles.split(',').map(s => s.trim()).filter(Boolean) : null;
  return { note: header.note ?? '', roles, expect: header.expect?.toLowerCase() || null };
}

// probes: the queries of probes/<model>/<family>/ too, each marked probe. A probe asks Power BI
// what dax-sql does not answer yet; the Oracle answers it (its golden is golden/<model>/<family>.json
// as a query's), the suite does not hold it: it moves to queries/ when DuckDB answers it as Power
// BI does (SPEC: DuckDB at 100% is an invariant).
export function loadQueries({ model: only, probes = false } = {}) {
  const out = [];
  for (const [root, probe] of [['queries', false], ...(probes ? [['probes', true]] : [])]) for (const model of dirs(join(ROOT, root))) {
    if (only && model !== only) continue;
    const info = modelInfo(model);
    for (const family of dirs(join(ROOT, root, model))) {
      const dir = join(ROOT, root, model, family);
      for (const file of readdirSync(dir).filter(f => f.endsWith('.dax') || f.endsWith('.sql')).sort()) {
        // A .sql query's text is the SELECT: dax-sql compiles it as it does DAX.
        const dax = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n'), sql = file.endsWith('.sql');
        const { note, roles, expect } = parseQuery(dax);
        // A SELECT names a measure bare or quoted (AGG(Orders), AGG("Sales Amount")).
        const low = dax.toLowerCase(), esc = n => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const named = sql ? [...info.measures.keys()].filter(n => new RegExp(`(^|[^a-z0-9_])${esc(n)}($|[^a-z0-9_])`).test(low)).map(n => `[${n}]`).join(' ') : '';
        const hash = sha(JSON.stringify([info.structure, dax, roles, closure(info.measures, dax + named, info.groups)]));
        out.push({ model, family, id: file.slice(0, -4), dax, note, roles, expect, hash, ...(sql && { sql: true }), ...(probe && { probe: true }) });
      }
    }
  }
  return out;
}

// Power BI's answers when the model is an Import one (golden-import/, the Oracle's too): only where
// they are not Direct Lake's; { hash, same: true } says they are.
export const IMPORT_GOLDENS = join(ROOT, 'golden-import');
export function loadImportGoldens(model, family) {
  const lake = loadGoldens(model, family);
  return Object.fromEntries(Object.entries(loadGoldens(model, family, IMPORT_GOLDENS))
    .map(([id, g]) => [id, g.same ? (lake[id]?.hash === g.hash ? lake[id] : undefined) : g]).filter(([, g]) => g));
}

export function loadGoldens(model, family, dir = join(ROOT, 'golden')) {
  const file = join(dir, model, `${family}.json`);
  if (!existsSync(file)) return {};
  const goldens = parseAnswer(readFileSync(file, 'utf8'));
  // Older exports passed through JS Number. If a column contains more digits than
  // Number can reproduce, the oracle preserved whole numbers: compare the entire column exactly.
  for (const g of Object.values(goldens)) for (const { rows } of g.results ?? [g]) {
    if (!rows) continue;
    const exact = new Set(), large = [];
    for (const row of rows) for (let j = 0; j < row.length; j++) {
      const v = row[j];
      if (typeof v !== 'bigint') continue;
      large.push([row, j]);
      if (String(Number(v)) !== String(v)) exact.add(j);
    }
    for (const [row, j] of large) if (!exact.has(j)) row[j] = Number(row[j]);
  }
  return goldens;
}

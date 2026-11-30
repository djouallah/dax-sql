// The public surface of a dax-sql checkout, as JSON: what a host builds against, and what Stable
// holds main to (a change to it stops stable moving, unless the run is told it is meant).
//   exports      the package's exports and their kinds
//   compiler     a compiler's methods, and the shape of what compileStatement returns
//   views        createViews()' methods, and the shape of what rewrite() returns for fixed
//                statements: CREATE, DROP, REFRESH, SHOW, a model SELECT
//   options      the option names each call takes (src/options.js)
//   errorCodes   every DaxError code src/ sets, wherever it sets one
//   factsCheck   the shape of what factsCheck() returns
// A shape is the value's structure: its keys, and for each value its kind (a text's value is left
// out: SQL changes with the compiler, a shape changes only when a host has to).
//
//   node conformance/tools/contract.mjs [<checkout>]
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? '.');
const load = p => import(pathToFileURL(join(root, p)).href);
const api = await load('src/index.js');
const options = await load('src/options.js');

const shape = v => {
  if (v === null || v === undefined) return String(v);
  if (Array.isArray(v)) return [...new Set(v.map(x => JSON.stringify(shape(x))))].map(x => JSON.parse(x));
  if (typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, shape(v[k])]));
  return typeof v;
};
const attempt = f => { try { return shape(f()); } catch (e) { return `throws ${e.code ?? e.name}`; } };
const methods = o => Object.keys(o ?? {}).filter(k => typeof o[k] === 'function').sort();

const model = { name: 'm', tables: [
  { name: 'Sales', columns: [{ name: 'k', type: 'int', key: true }, { name: 'p', type: 'int' }, { name: 'Amount', type: 'double' }],
    measures: [{ name: 'Total', dax: 'SUM(Sales[Amount])' }] },
  { name: 'Product', columns: [{ name: 'p', type: 'int', key: true }, { name: 'Color', type: 'string' }] },
], relationships: [{ from: { table: 'Sales', column: 'p' }, to: { table: 'Product', column: 'p' } }] };
const compiler = api.createCompiler(model);
const views = api.createViews();
try { views.define('v', model, { path: 'v.json' }); } catch { /* an older define: its shape below says so */ }

// Every code a DaxError is given in src/: { code: 'X' }, and fail(..., 'X') (views.js).
const files = dir => readdirSync(dir).flatMap(f => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith('.js') ? [join(dir, f)] : []));
const codes = new Set();
for (const f of files(join(root, 'src'))) {
  const t = readFileSync(f, 'utf8');
  for (const m of t.matchAll(/code:\s*'([A-Z_]+)'/g)) codes.add(m[1]);
  for (const m of t.matchAll(/\bfail\([^;]*?,\s*'([A-Z_]+)'\)/g)) codes.add(m[1]);
}

const surface = {
  exports: Object.keys(api).sort().map(k => `${k}: ${typeof api[k]}`),
  compiler: {
    methods: methods(compiler),
    compileStatement: attempt(() => compiler.compileStatement('SELECT Color, AGG(Total) FROM model GROUP BY Color')),
  },
  views: {
    methods: methods(views),
    rewrite: {
      create: attempt(() => views.rewrite("CREATE SEMANTIC VIEW w FROM 'w.json'")),
      drop: attempt(() => views.rewrite('DROP SEMANTIC VIEW IF EXISTS v')),
      refresh: attempt(() => views.rewrite('REFRESH SEMANTIC VIEW v')),
      show: attempt(() => views.rewrite('SHOW SEMANTIC VIEWS')),
      select: attempt(() => views.rewrite('SELECT Color, AGG(Total) FROM v GROUP BY Color')),
    },
  },
  options: Object.fromEntries(Object.entries(options).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v))
    .map(([k, v]) => [k, Object.keys(v).sort()]).sort()),
  errorCodes: [...codes].sort(),
  factsCheck: attempt(() => compiler.factsCheck()),
  factsCheckIncremental: attempt(() => compiler.factsCheck({ previous: { orphans: {}, trailingSpaces: {} }, changes: { Sales: 'same', Product: 'same' } })),
};
console.log(JSON.stringify(surface, null, 1));

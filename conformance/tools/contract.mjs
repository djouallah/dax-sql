// The public surface of a dax-sql checkout, as JSON: what a host builds against. Its exports, the
// methods of a compiler and of createViews(), the option names each takes (src/options.js), the
// error codes, and the keys of what factsCheck() returns. Stable prints the difference between
// main's and the stable commit's.
//
//   node conformance/tools/contract.mjs [<checkout>]
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = resolve(process.argv[2] ?? '.');
const load = p => import(pathToFileURL(join(root, p)).href);
const api = await load('src/index.js');
const options = await load('src/options.js');

const model = { tables: [{ name: 'T', columns: [{ name: 'k', type: 'int', key: true }, { name: 'v', type: 'string' }] }] };
const methods = o => Object.keys(o ?? {}).filter(k => typeof o[k] === 'function').sort();
const compiler = api.createCompiler(model);
let facts = null;
try { facts = Object.keys(compiler.factsCheck?.() ?? {}).sort(); } catch (e) { facts = `throws: ${e.message}`; }
let views = null;
try { views = methods(api.createViews?.()); } catch (e) { views = `throws: ${e.message}`; }

const surface = {
  exports: Object.keys(api).sort().map(k => `${k}: ${typeof api[k]}`),
  compiler: methods(compiler),
  views,
  options: Object.fromEntries(Object.entries(options).filter(([, v]) => v && typeof v === 'object' && !Array.isArray(v))
    .map(([k, v]) => [k, Object.keys(v).sort()]).sort()),
  errorCodes: [...new Set([...readFileSync(join(root, 'src/errors.js'), 'utf8').matchAll(/code: '([A-Z_]+)'/g)].map(m => m[1]))].sort(),
  factsCheck: facts,
};
console.log(JSON.stringify(surface, null, 1));

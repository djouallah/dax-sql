// One deterministic line per query so CI can diff revisions without logging large SQL strings.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmslToModel } from '../../formats/tmsl.js';
import { loadQueries, modelDir } from './suite.mjs';

const { createCompiler, DaxError } = await import(pathToFileURL(resolve(process.argv[2], 'src', 'index.js')));
const compilers = new Map();
for (const q of loadQueries({})) {
  const key = JSON.stringify([q.model, q.roles]);
  let result;
  try {
    if (!compilers.has(key)) {
      const model = tmslToModel(JSON.parse(readFileSync(resolve(modelDir(q.model), 'model.bim'), 'utf8')));
      compilers.set(key, createCompiler(model, {
        columnNames: 'dax', user: 'oracle@dax-sql.invalid', userObjectId: '00000000-0000-0000-0000-000000000000',
        ...(q.roles ? { roles: q.roles } : {}),
      }));
    }
    const sql = compilers.get(key).compileAll(q.dax).map(s => s.sql);
    result = createHash('sha256').update(JSON.stringify(sql)).digest('hex');
  } catch (e) {
    if (!(e instanceof DaxError)) throw e;
    result = JSON.stringify([e.code, e.message]);
  }
  console.log(`${q.model}/${q.family}/${q.id}`, result);
}

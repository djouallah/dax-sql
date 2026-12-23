// Whether the installed package works on its own (test.yml's package job copies this file beside a
// node_modules that holds dax-sql alone): each export loads, and a query compiles on each dialect.
import { readFileSync } from 'node:fs';
import { createCompiler } from 'dax-sql';

const { exports, version } = JSON.parse(readFileSync('node_modules/dax-sql/package.json', 'utf8'));
for (const path of Object.keys(exports)) {
  const names = Object.keys(await import(`dax-sql${path.slice(1)}`));
  if (!names.length) throw new Error(`${path} exports nothing`);
}
const model = { tables: [
  { name: 'P', columns: [{ name: 'k', type: 'int', key: true }, { name: 'color', type: 'string' }] },
  { name: 'S', columns: [{ name: 'k', type: 'int' }, { name: 'v', type: 'double' }], measures: [{ name: 'Sales', dax: 'SUM(S[v])' }] },
], relationships: [{ from: { table: 'S', column: 'k' }, to: { table: 'P', column: 'k' } }] };
for (const dialect of ['duckdb', 'tsql', 'polars', 'sparksql']) {
  const { sql } = createCompiler(model, { dialect }).compile('EVALUATE SUMMARIZECOLUMNS(P[color], "s", [Sales], "r", RANKX(ALL(P[color]), [Sales]))');
  if (!/^\s*(SELECT|WITH)\b/i.test(sql)) throw new Error(`${dialect}: ${sql.slice(0, 80)}`);
}
console.log(`dax-sql ${version} on Node ${process.version}: ${Object.keys(exports).length} exports, 4 dialects`);
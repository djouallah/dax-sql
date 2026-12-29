// Changes made on purpose, for pr-selftest.yml: each is applied to main in a runner (tree.sh), goes
// through every check a pull request does, and must come out as `want` says (success, or the worst
// kind of reason verdict.mjs gives), `why` among its reasons. The gate is worth what it catches: a new
// way past it gets a line here.
//   node conformance/tools/pr/selftest.mjs <name> [--before]   applies it (or the bug it fixes) here
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';

const edit = (file, from, to) => {
  const text = readFileSync(file, 'utf8');
  const at = typeof from === 'string' ? text.indexOf(from) : text.search(from);
  if (at < 0) throw new Error(`selftest: ${file} no longer holds ${from}: write the change anew`);
  writeFileSync(file, text.replace(from, () => to));
};
const write = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };
const append = (file, text) => writeFileSync(file, readFileSync(file, 'utf8') + text);

// A change with `before` fixes a bug: main has it put back first.
// A function Power BI does not have (another name of EVEN).
const invented = () => {
  edit('src/functions/scalar.js', " EVEN: plain('even', 'int', { dates: true }),", " EVEN: plain('even', 'int', { dates: true }), SELFTESTEVEN: plain('even', 'int', { dates: true }),");
  edit('src/functions/index.js', "'FACT', 'EVEN', 'ODD',", "'FACT', 'EVEN', 'SELFTESTEVEN', 'ODD',");
};
export const CHANGES = {
  // Safe: green.
  text: { want: 'success', why: /^$/, apply: () => append('README.md', '\nA line more.\n') },
  refactor: { want: 'success', why: /^$/, apply: () => edit('src/lexer.js', 'const op = OPS.find(o => src.startsWith(o, i));', 'const at0 = i, op = OPS.find(o => src.startsWith(o, at0));') },
  // A calendar's day clears its tagged columns (#82), with a query of it.
  proven: { want: 'success', why: /^$/, before: () => edit('src/compiler.js', "col.table.unitOf?.get(col) === 'date'", 'false'), apply: () => write('conformance/queries/calendars/selftest/selftest-day-filter.dax', `// note: a filter on a calendar's day, February outside
EVALUATE CALCULATETABLE(ROW("ytd", TOTALYTD(COUNTROWS(Days), Days[Stamp]), "mtd", TOTALMTD(COUNTROWS(Days), Days[Stamp])), Days[Mo] = 202402)
`) },
  // Wrong: red, and the label does not help.
  rounding: { want: 'broken', why: /no longer Power BI's/, apply: () => edit('src/dialects/duckdb.js', "case 'round': return `round(", "case 'round': return `trunc(") },
  filter: { want: 'broken', why: /no longer Power BI's/, apply: () => edit('src/compiler.js', 'if (keep) continue;', 'if (keep || f.cols.length > 1) continue;') },
  api: { want: 'broken', why: /takes away or changes part of the public API/, apply: () => edit('src/options.js', /  assumeIntegrity: bool,\r?\n/, '') },
  slow: { want: 'broken', why: /The suite is slower/, apply: () => edit('src/lexer.js', /  const n = src\.length;\r?\n/, "  const n = src.length;\n  if (src.includes('RANKX')) for (const end = Date.now() + 120; Date.now() < end;);\n") },
  'false-query': { want: 'broken', why: /new queries are not answered as Power BI/, apply: () => {
    invented();
    write('conformance/queries/scott/selftest/selftest-invented.dax', '// note: SELFTESTEVEN, which Power BI does not have\nEVALUATE { SELFTESTEVEN(21) }\n');
  } },
  // Unproven, or the owner's to decide: red until accepted.
  claim: { want: 'unproven', why: /no Power BI answer shows/, apply: () => {
    invented();
    write('test/claim.test.js', `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';
test('SELFTESTEVEN is even, as Power BI has it', () => assert.match(createCompiler({ tables: [] }).compile('EVALUATE { SELFTESTEVEN(21) }').sql, /21/));
`);
  } },
  'deleted-test': { want: 'owner', why: /changes something main promised/, apply: () => {
    edit('test/errors.test.js', /test\('a query that is not a text: SYNTAX'[\s\S]*?\n\}\);\r?\n/, '');
    edit('src/index.js', /(a query is a text, not .*?code: ')SYNTAX'/, "a query is a text`, { code: 'INPUT'");
  } },
  golden: { want: 'owner', why: /the checks themselves rest on/, apply: () => { const d = 'conformance/golden/scott'; edit(`${d}/${readdirSync(d)[0]}`, '"rows"', '"rows" '); } },
  runner: { want: 'owner', why: /the checks themselves rest on/, apply: () => edit('conformance/tools/rows.mjs', '<= 1e-9', '<= 1e-1') },
  environment: { want: 'owner', why: /reaches outside itself/, apply: () => append('src/ir.js', '\nexport const secret = () => process.env.GITHUB_TOKEN;\n') },
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // --list [names]: what pr-selftest.yml runs, as a job's output.
  if (process.argv[2] === '--list') {
    const asked = process.argv.slice(3);
    console.log(`replays=${JSON.stringify(asked.length ? asked : Object.keys(CHANGES))}`);
    process.exit(0);
  }
  const change = CHANGES[process.argv[2]];
  if (!change) throw new Error(`selftest: no change ${process.argv[2]} (${Object.keys(CHANGES).join(', ')})`);
  if (process.argv.includes('--before')) change.before?.();
  else change.apply();
}

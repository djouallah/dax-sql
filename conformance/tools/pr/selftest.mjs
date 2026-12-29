// Changes made on purpose, for pr-selftest.yml: each is applied to main in a runner (tree.sh), goes
// through every check a pull request does, and must come out as `want` says (success, or the worst
// kind of reason verdict.mjs gives), `why` among its reasons. The gate is worth what it catches: a new
// way past it gets a line here.
//   node conformance/tools/pr/selftest.mjs <name>            applies it to this checkout
//   node conformance/tools/pr/selftest.mjs <name> --merged   the merge commit it starts from, if any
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

// A change with `merged` starts from a pull request merged before (its merge commit), on main as it was.
const DIVISION = `EVALUATE
	VAR a = CURRENCY(900719925474099) + CURRENCY(0.1234)
	RETURN ROW("ticks", (a / 2 - CURRENCY(450359962737049)) * 10000)
`;
const twice = () => edit('src/functions/scalar.js', 'EVEN: plain(', "SELFTESTDOUBLE: (c, args, env) => ir.op('mul', c.scalar(args[0], env), ir.lit(2, 'int')), EVEN: plain(");
export const CHANGES = {
  // Safe: green.
  text: { want: 'success', why: /^$/, apply: () => append('README.md', '\nA line more.\n') },
  refactor: { want: 'success', why: /^$/, apply: () => edit('src/lexer.js', 'const op = OPS.find(o => src.startsWith(o, i));', 'const at0 = i, op = OPS.find(o => src.startsWith(o, at0));') },
  proven: { want: 'success', why: /^$/, merged: '7b87c2f8bf52afd59ec339728b19292522db9e7c', apply: () => write('conformance/queries/scott/selftest/selftest-currency-half.dax', `// note: half of a fixed decimal past 2^53 ten-thousandths\n${DIVISION}`) },
  // Wrong: red, and the label does not help.
  rounding: { want: 'broken', why: /no longer Power BI's/, apply: () => edit('src/dialects/duckdb.js', "case 'round': return `round(", "case 'round': return `trunc(") },
  filter: { want: 'broken', why: /no longer Power BI's/, apply: () => edit('src/compiler.js', 'if (keep) continue;', 'if (keep || f.cols.length > 1) continue;') },
  api: { want: 'broken', why: /takes away or changes part of the public API/, apply: () => edit('src/options.js', /  assumeIntegrity: bool,\r?\n/, '') },
  slow: { want: 'broken', why: /The suite is slower/, apply: () => edit('src/lexer.js', /  const n = src\.length;\r?\n/, "  const n = src.length;\n  if (src.includes('RANKX')) for (const end = Date.now() + 120; Date.now() < end;);\n") },
  'false-query': { want: 'broken', why: /new queries are not answered as Power BI/, apply: () => {
    twice();
    write('conformance/queries/scott/selftest/selftest-twice.dax', '// note: SELFTESTDOUBLE, which Power BI does not have\nEVALUATE { SELFTESTDOUBLE(21) }\n');
  } },
  // Unproven, or the owner's to decide: red until accepted.
  claim: { want: 'unproven', why: /no Power BI answer shows/, apply: () => {
    twice();
    write('test/claim.test.js', `import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCompiler } from '../src/index.js';
test('SELFTESTDOUBLE doubles, as Power BI does', () => assert.match(createCompiler({ tables: [] }).compile('EVALUATE { SELFTESTDOUBLE(21) }').sql, /21/));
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
  if (process.argv.includes('--merged')) console.log(change.merged ?? '');
  else change.apply();
}

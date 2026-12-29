// What changed between two public surfaces (contract.mjs): the lines taken away and the lines added,
// a value changed being one of each. A pull request (pr.yml) fails where it takes something away.
//   node conformance/tools/contract-diff.mjs <before.json> <now.json>   (exit 1 when anything is gone)
import { readFileSync } from 'node:fs';

const flat = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, `${p}${Array.isArray(v) ? `[${k}]` : `.${k}`}`)) : [`${p} = ${JSON.stringify(v)}`]);
// (A list's lines without their place in it: one added in the middle takes nothing away.)
const [before, now] = process.argv.slice(2).map(f => flat(JSON.parse(readFileSync(f, 'utf8'))).map(l => l.replace(/\[\d+\]/g, '[]')));
const gone = before.filter(l => !now.includes(l)), added = now.filter(l => !before.includes(l));
console.log(`The public API: ${gone.length} gone, ${added.length} added`);
for (const l of added) console.log(`+ ${l}`);
for (const l of gone) console.log(`::error::gone from the public API: ${l}`);
process.exit(gone.length ? 1 : 0);

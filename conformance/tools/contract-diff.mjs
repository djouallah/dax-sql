// What changed between two public surfaces (contract.mjs): the lines taken away and the lines added,
// a value changed being one of each. For stable's answer; and for a pull request (pr.yml), which fails
// where it takes something away.
//   node conformance/tools/contract-diff.mjs <before.json> <now.json>   (exit 1 when anything is gone)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const flat = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, `${p}${Array.isArray(v) ? `[${k}]` : `.${k}`}`)) : [`${p} = ${JSON.stringify(v)}`]);
export function surfaceDiff(base, now) {
  const a = new Set(flat(base)), b = new Set(flat(now));
  return { removed: [...a].filter(x => !b.has(x)), added: [...b].filter(x => !a.has(x)) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // (A list's lines without their place in it: one added in the middle takes nothing away.)
  const [before, now] = process.argv.slice(2).map(f => flat(JSON.parse(readFileSync(f, 'utf8'))).map(l => l.replace(/\[\d+\]/g, '[]')));
  const gone = before.filter(l => !now.includes(l)), added = now.filter(l => !before.includes(l));
  console.log(`The public API: ${gone.length} gone, ${added.length} added`);
  for (const l of added) console.log(`+ ${l}`);
  for (const l of gone) console.log(`::error::gone from the public API: ${l}`);
  process.exit(gone.length ? 1 : 0);
}

// Whether the random grammar (fuzz-grammar.mjs) still asks what it asked: blind.yml holds the
// grammar of the commit a round runs at to the grammar of the last round's commit. A function the
// old grammar drew and the new one never draws fails the round before Power BI is asked, so the
// grammar can grow but not quietly drop what dax-sql gets wrong.
//   node conformance/tools/grammar-coverage.mjs <old checkout> <new checkout>
// Each grammar draws the same many queries a model (the extended grammar, a fixed seed); a
// construct: a function name (NAME followed by "("), or "roles" for a query run under a role.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const N = 3000, SEED = 1;
const [oldRoot, newRoot] = process.argv.slice(2);
if (!newRoot) throw new Error('usage: node conformance/tools/grammar-coverage.mjs <old checkout> <new checkout>');

async function coverage(root) {
  const { generator, CONFIG } = await import(pathToFileURL(join(root, 'conformance', 'tools', 'fuzz-grammar.mjs')).href);
  const out = {};
  for (const model of Object.keys(CONFIG)) {
    const g = generator(model, SEED, { extended: true }), seen = new Set();
    for (let i = 0; i < N; i++) {
      const { dax, roles } = g.query();
      for (const [, f] of dax.matchAll(/\b([A-Z][A-Z0-9]*(?:\.[A-Z0-9]+)*)\s*\(/g)) seen.add(f);
      if (roles) seen.add('roles');
    }
    out[model] = seen;
  }
  return out;
}

const before = await coverage(oldRoot), after = await coverage(newRoot);
let dropped = 0;
for (const [model, fs] of Object.entries(before)) {
  const now = after[model];
  const lost = now ? [...fs].filter(f => !now.has(f)) : ['the whole model'];
  const gained = now ? [...now].filter(f => !fs.has(f)) : [];
  dropped += lost.length;
  console.log(`${model}: ${now?.size ?? 0} constructs${lost.length ? `; DROPPED ${lost.join(', ')}` : ''}${gained.length ? `; new ${gained.join(', ')}` : ''}`);
}
if (dropped) {
  console.log(`\nThe grammar no longer draws ${dropped} construct(s) the last round's did: a blind round may not ask less.`);
  process.exit(1);
}

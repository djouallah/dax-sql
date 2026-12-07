// Whether Power BI gives the same answer again: the goldens as committed (git HEAD) against the
// goldens an Oracle run with --all just wrote (the working tree), held as determinism.mjs holds two
// runs of an engine: rows in order where the query orders them, as a multiset where it does not;
// values the same (a number within 1e-9); an error in both or neither. A golden that moves is
// no answer to hold an engine to: each one is listed, and the exit is 1.
//
//   node conformance/tools/oracle-repeat.mjs      (after oracle.py --all; Oracle's `repeat` input)
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { differences } from './determinism.mjs';
import { loadQueries } from './suite.mjs';

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const golden = join(ROOT, 'golden');
const ordered = new Map(loadQueries({ probes: true }).map(q => [`${q.model}/${q.family}/${q.id}`, /\bORDER\s+BY\b/i.test(q.dax.replace(/\/\/.*$/gm, ''))]));
const was = {}, now = {};
for (const model of readdirSync(golden)) for (const f of readdirSync(join(golden, model)).filter(f => f.endsWith('.json'))) {
  const family = f.slice(0, -5), rel = `conformance/golden/${model}/${f}`;
  let before = {};
  try { before = JSON.parse(execFileSync('git', ['show', `HEAD:${rel}`], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 30 })); } catch { /* new file */ }
  const after = existsSync(join(golden, model, f)) ? JSON.parse(readFileSync(join(golden, model, f), 'utf8')) : {};
  const put = (into, entries) => { for (const [id, g] of Object.entries(entries)) { const k = `${model}/${family}/${id}`; into[k] = { ordered: ordered.get(k) ?? false, ...g }; } };
  put(was, before); put(now, after);
}
// A query whose golden changed hash (its text changed) is a new question, not a repeat.
for (const k of Object.keys(now)) if (was[k] && was[k].hash !== now[k].hash) { delete was[k]; delete now[k]; }
const { total, differ } = differences(was, now);
for (const d of differ) console.log(`DIFFERS ${d.id}\n    committed: ${d.a}\n    asked now: ${d.b}`);
console.log(`${total - differ.length} of ${total} goldens the same, ${differ.length} differ`);
process.exit(differ.length ? 1 : 0);

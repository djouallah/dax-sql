// The tpcds queries at a scale factor by two compilers on one runner (scale-run.mjs --report): those
// that ran by the first and by the second fail, time out, are missing, or take more than twice as long
// and 1 s more. For stable's answer (stable-answer.mjs) and a pull request's (pr.yml).
//   node conformance/tools/tpcds/scale-regress.mjs <before.json> <now.json>   (exit 1 when any)
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// (A query Power BI rejects, expect: error, refused by the compiler: that is its answer.)
const rejects = id => { const f = join('conformance/queries/tpcds', `${id}.dax`); return existsSync(f) && /^\/\/ expect: error\b/m.test(readFileSync(f, 'utf8')); };
export const failed = r => !!(r.error || (r.compileError && !rejects(r.id)));
export function regressions(before, now) {
  const byId = new Map(now.map(r => [r.id, r]));
  return before.filter(r => !failed(r)).flatMap(({ id, ms }) => {
    const r = byId.get(id);
    if (!r) return [`${id}: missing`];
    if (failed(r)) return [`${id}: ${r.error ?? r.compileError} (before: ${ms} ms)`];
    return r.ms > 2 * ms && r.ms - ms > 1000 ? [`${id}: ${r.ms} ms (before: ${ms} ms)`] : [];
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [before, now] = process.argv.slice(2).map(f => JSON.parse(readFileSync(f, 'utf8')));
  if (!before.length || !now.length) throw new Error('scale-regress: an empty report');
  const bad = regressions(before, now);
  console.log(`${now.filter(r => !failed(r)).length} of ${now.length} run (before: ${before.filter(r => !failed(r)).length}); ${bad.length} regressed`);
  for (const b of bad) console.log(`::error::${b}`);
  process.exit(bad.length ? 1 : 0);
}

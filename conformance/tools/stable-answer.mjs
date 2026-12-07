// Stable's answer (.github/workflows/stable.yml): whether main's commit may become stable. Reads the
// jobs' results (RESULTS: the workflow's `needs`), the suite's reports (this commit's compiler and
// the stable commit's, plain and with orphans known), the SF1 reports (both compilers, one runner),
// and the public surface of both (contract.mjs). Writes a table to the run's summary, and fails when:
//   - a job failed;
//   - a query of the suite is not answered as Power BI answers it, plain or with orphans known:
//     DuckDB stays at 0 mismatches;
//   - a query the stable commit matched no longer matches, or is missing from the report;
//   - an answer of this commit's differs between its legs: plain, orphans known, rows in any order
//     where the SQL sets none (determinism.mjs);
//   - at SF1, a query that ran at stable fails or times out now, takes more than twice as long and
//     1 s more, or is missing (a query Power BI rejects, refused by the compiler now, is answered);
//   - the public surface changed, unless the run was told the change is meant (ACCEPT_CONTRACT);
//   - the suite is slower than at stable (bench-verdict.mjs), the queries the stable commit
//     answered otherwise than Power BI left out: a right answer may cost more than a wrong one.
//
//   RESULTS='{...}' ACCEPT_CONTRACT=false node conformance/tools/stable-answer.mjs <suite dir> <scale dir> <contract dir> <speed dir>
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { differences } from './determinism.mjs';
import { slowdowns } from '../engines/dax-sql/bench-verdict.mjs';

const [suiteDir, scaleDir, contractDir, speedDir] = process.argv.slice(2);
const needs = JSON.parse(process.env.RESULTS ?? '{}');
const accept = process.env.ACCEPT_CONTRACT === 'true';
const read = f => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
const out = [], fail = [], notes = [];

for (const [job, r] of Object.entries(needs)) {
  if (job === 'conformance' || job === 'scale' || job === 'speed') continue;
  out.push(`| ${job} | ${r.result} |`);
  if (r.result !== 'success') fail.push(job);
}

// The suite, plain and with orphans known.
for (const facts of ['plain', 'orphans']) {
  const name = `conformance (${facts})`;
  const now = read(join(suiteDir, `this-${facts}.json`)), base = read(join(suiteDir, `stable-${facts}.json`));
  if (!now || !base || needs.conformance?.result !== 'success') { out.push(`| ${name} | ${needs.conformance?.result ?? 'missing'}: no suite results |`); fail.push(name); continue; }
  const m = r => new Map(r.queries.map(q => [q.id, q.outcome]));
  const a = m(base), b = m(now), count = x => [...x.values()].filter(o => o === 'match').length;
  const missing = [...a].filter(([id, o]) => o === 'match' && !b.has(id)).map(([id]) => id);
  const lost = [...a].filter(([id, o]) => o === 'match' && b.has(id) && b.get(id) !== 'match').map(([id]) => id);
  const gained = [...b].filter(([id, o]) => o === 'match' && a.get(id) !== 'match').length;
  out.push(`| ${name} | ${count(b)} of ${b.size} match (stable ${base.sha.slice(0, 7)}: ${count(a)}); ${gained} more, ${lost.length} regressed, ${missing.length} missing from the report |`);
  const unmatched = [...b].filter(([, o]) => o !== 'match').map(([id]) => id);
  if (unmatched.length) out.push(`| ${name}: 0 mismatches | ${unmatched.length} not matching Power BI |`);
  if (lost.length || missing.length || unmatched.length) fail.push(name);
  if (unmatched.length) notes.push('', `Not matching Power BI, ${facts} (stable needs 0 mismatches):`, ...unmatched.map(id => `- ${id}`));
  if (lost.length) notes.push('', `Regressed, ${facts} (matched at the stable commit, not now):`, ...lost.map(id => `- ${id}`));
  if (missing.length) notes.push('', `Missing from this commit's report, ${facts} (the run stopped before them?):`, ...missing.map(id => `- ${id}`));
}

// Determinism: this commit's answers the same in every leg.
{
  const plain = read(join(suiteDir, 'answers-this-plain.json'));
  for (const leg of ['orphans', 'unordered']) {
    const name = `determinism (plain vs ${leg})`, other = read(join(suiteDir, `answers-this-${leg}.json`));
    if (!plain || !other) { out.push(`| ${name} | no answers |`); fail.push(name); continue; }
    const { total, differ } = differences(plain, other);
    out.push(`| ${name} | ${total - differ.length} of ${total} the same, ${differ.length} differ |`);
    if (differ.length) { fail.push(name); notes.push('', `Answers that differ, plain vs ${leg}:`, ...differ.map(d => `- ${d.id}\n  plain: \`${d.a}\`\n  ${leg}: \`${d.b}\``)); }
  }
}

// SF1: both compilers on one runner. (A timeout is the query's error: scale-run sets it.)
{
  const now = read(join(scaleDir, 'scale-this.json')), base = read(join(scaleDir, 'scale-stable.json'));
  if (!now || !base || needs.scale?.result !== 'success') { out.push(`| scale | ${needs.scale?.result ?? 'missing'}: no SF1 results |`); fail.push('scale'); }
  else {
    // A query Power BI rejects (expect: error) refused by the compiler: that is its answer, no regression.
    const rejects = id => { const f = join('conformance/queries/tpcds', `${id}.dax`); return existsSync(f) && /^\/\/ expect: error\b/m.test(readFileSync(f, 'utf8')); };
    const bad = r => !!(r.error || (r.compileError && !rejects(r.id)));
    const sound = new Map(base.filter(r => !bad(r)).map(r => [r.id, r.ms]));
    const byId = new Map(now.map(r => [r.id, r]));
    const lost = [...sound].flatMap(([id, ms]) => {
      const r = byId.get(id);
      if (!r) return [`${id}: missing from this commit's report`];
      if (bad(r)) return [`${id}: ${r.error ?? r.compileError} (stable: ${ms} ms)`];
      return r.ms > 2 * ms && r.ms - ms > 1000 ? [`${id}: ${r.ms} ms (stable: ${ms} ms)`] : [];
    });
    out.push(`| scale | SF1: ${now.length - now.filter(bad).length} of ${now.length} run within 30 s (stable: ${base.length - base.filter(bad).length}); ${lost.length} regressed |`);
    if (lost.length) { fail.push('scale'); notes.push('', 'Regressed at SF1 (ran at the stable commit):', ...lost.map(x => `- ${x}`)); }
  }
}

// The public surface: a change stops stable unless it is meant.
{
  const now = read(join(contractDir, 'contract-this.json')), base = read(join(contractDir, 'contract-stable.json'));
  if (!now || !base) { out.push('| contract | no surface to compare |'); fail.push('contract'); }
  else {
    const flat = (v, p = '') => (v && typeof v === 'object' ? Object.entries(v).flatMap(([k, x]) => flat(x, `${p}${Array.isArray(v) ? `[${k}]` : `.${k}`}`)) : [`${p} = ${JSON.stringify(v)}`]);
    const a = new Set(flat(base)), b = new Set(flat(now));
    const removed = [...a].filter(x => !b.has(x)), added = [...b].filter(x => !a.has(x));
    const changed = removed.length + added.length;
    out.push(`| contract | ${changed ? `${changed} change(s)${accept ? ', accepted' : ''}` : 'unchanged'} |`);
    if (changed && !accept) fail.push('contract');
    if (changed) notes.push('', `The public surface, against stable${accept ? ' (accepted by this run)' : ' (not accepted: run again with accept_contract to move stable with it)'}:`, '```diff', ...removed.map(x => `- ${x}`), ...added.map(x => `+ ${x}`), '```');
  }
}

// Speed: this commit's times against stable's, the queries stable answered wrong left out.
{
  const times = read(join(speedDir ?? '', 'speed.json')), base = read(join(suiteDir, 'stable-plain.json'));
  if (!times || !base || needs.speed?.result !== 'success') { out.push(`| speed | ${needs.speed?.result ?? 'missing'}: no times |`); fail.push('speed'); }
  else {
    const matched = new Set(base.queries.filter(q => q.outcome === 'match').map(q => q.id));
    const kept = times.timed.filter(([k]) => matched.has(k)), left = times.timed.length - kept.length;
    const bad = slowdowns(kept);
    out.push(`| speed | ${kept.length} queries timed against stable (${left} left out: stable answered them otherwise than Power BI); ${bad.length ? `${bad.length} slower` : 'none slower'} |`);
    if (bad.length) { fail.push('speed'); notes.push('', 'Slower than at stable:', ...bad.map(x => `- ${x}`)); }
  }
}

const verdict = fail.length ? `stable stays: ${fail.join(', ')} failed` : 'stable moves to this commit';
const text = [`### ${verdict}`, '', '| check | result |', '|---|---|', ...out, ...notes].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
console.log(text);
process.exit(fail.length ? 1 : 0);

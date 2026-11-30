// Stable's answer (.github/workflows/stable.yml): whether main's commit may become stable. Reads the
// jobs' results (RESULTS: the workflow's `needs`), the suite's reports (this commit's compiler and
// the stable commit's, plain and with orphans known), the SF1 reports (both compilers, one runner),
// and the public surface of both (contract.mjs). Writes a table to the run's summary, and fails when:
//   - a job failed;
//   - a query the stable commit matched no longer matches, or is missing from the report (a query
//     the stable commit matched in one leg and not the other, its own code giving two answers in
//     one run, is not protected: it matched by chance; the summary lists each one);
//   - at SF1, a query that ran at stable fails or times out now, takes more than twice as long and
//     1 s more, or is missing;
//   - the public surface changed, unless the run was told the change is meant (ACCEPT_CONTRACT).
//
//   RESULTS='{...}' ACCEPT_CONTRACT=false node conformance/tools/stable-answer.mjs <suite dir> <scale dir> <contract dir>
import { existsSync, readFileSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';

const [suiteDir, scaleDir, contractDir] = process.argv.slice(2);
const needs = JSON.parse(process.env.RESULTS ?? '{}');
const accept = process.env.ACCEPT_CONTRACT === 'true';
const read = f => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null);
const out = [], fail = [], notes = [];

for (const [job, r] of Object.entries(needs)) {
  if (job === 'conformance' || job === 'scale') continue;
  out.push(`| ${job} | ${r.result} |`);
  if (r.result !== 'success') fail.push(job);
}

// Queries the stable commit answered differently in its two legs: matched by chance, not protected.
const legs = ['plain', 'orphans'].map(f => read(join(suiteDir, `stable-${f}.json`)));
const unsettled = new Set();
if (legs[0] && legs[1]) {
  const [p, o] = legs.map(r => new Map(r.queries.map(q => [q.id, q.outcome === 'match'])));
  for (const id of new Set([...p.keys(), ...o.keys()])) if (p.get(id) !== o.get(id) && (p.get(id) || o.get(id))) unsettled.add(id);
}

// The suite, plain and with orphans known.
for (const facts of ['plain', 'orphans']) {
  const name = `conformance (${facts})`;
  const now = read(join(suiteDir, `this-${facts}.json`)), base = read(join(suiteDir, `stable-${facts}.json`));
  if (!now || !base || needs.conformance?.result !== 'success') { out.push(`| ${name} | ${needs.conformance?.result ?? 'missing'}: no suite results |`); fail.push(name); continue; }
  const m = r => new Map(r.queries.map(q => [q.id, q.outcome]));
  const a = m(base), b = m(now), count = x => [...x.values()].filter(o => o === 'match').length;
  const missing = [...a].filter(([id, o]) => o === 'match' && !b.has(id)).map(([id]) => id);
  const lost = [...a].filter(([id, o]) => o === 'match' && b.has(id) && b.get(id) !== 'match' && !unsettled.has(id)).map(([id]) => id);
  const gained = [...b].filter(([id, o]) => o === 'match' && a.get(id) !== 'match').length;
  out.push(`| ${name} | ${count(b)} of ${b.size} match (stable ${base.sha.slice(0, 7)}: ${count(a)}); ${gained} more, ${lost.length} regressed, ${missing.length} missing from the report, ${unsettled.size} not protected |`);
  if (lost.length || missing.length) fail.push(name);
  if (lost.length) notes.push('', `Regressed, ${facts} (matched at the stable commit, not now):`, ...lost.map(id => `- ${id}`));
  if (missing.length) notes.push('', `Missing from this commit's report, ${facts} (the run stopped before them?):`, ...missing.map(id => `- ${id}`));
}

if (unsettled.size) {
  const now = ['plain', 'orphans'].map(f => read(join(suiteDir, `this-${f}.json`)));
  const at = (r, id) => r?.queries.find(q => q.id === id)?.outcome ?? 'missing';
  notes.push('', 'Not protected (the stable commit matched them in one leg only; stable plain / orphans, now plain / orphans):',
    ...[...unsettled].sort().map(id => `- ${id}: ${at(legs[0], id)} / ${at(legs[1], id)}, now ${at(now[0], id)} / ${at(now[1], id)}`));
}

// SF1: both compilers on one runner. (A timeout is the query's error: scale-run sets it.)
{
  const now = read(join(scaleDir, 'scale-this.json')), base = read(join(scaleDir, 'scale-stable.json'));
  if (!now || !base || needs.scale?.result !== 'success') { out.push(`| scale | ${needs.scale?.result ?? 'missing'}: no SF1 results |`); fail.push('scale'); }
  else {
    const bad = r => !!(r.error || r.compileError);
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

const verdict = fail.length ? `stable stays: ${fail.join(', ')} failed` : 'stable moves to this commit';
const text = [`### ${verdict}`, '', '| check | result |', '|---|---|', ...out, ...notes].join('\n');
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
console.log(text);
process.exit(fail.length ? 1 : 0);

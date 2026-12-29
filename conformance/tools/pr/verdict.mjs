// A pull request's verdict (pr-verdict.yml): green when it is proven safe, else red or pending, with
// why in plain words. A function of what was found, so test/pr-verdict.test.js holds each rule:
//   files      the changed files (GitHub's list)
//   isolation  ways out of the compiler its code adds (rules.mjs)
//   jobs       the results of pr.yml's jobs, by name
//   facts      what pr.yml found (facts.mjs): main and the pull request side by side
//   added      its new queries, as main reads them (sweep.mjs)
//   powerbi    Power BI's answers, by question; null when not asked yet
//   accepted   the owner's label; stale: main changed since it was tested
// Three kinds of red: `broken` (the label never accepts it), `unproven` and `owner` (it does).
// Whatever is missing is not green.
import { outcome } from '../outcome.mjs';
import { classify, isQueryCode } from './rules.mjs';

// pr.yml's jobs, each of which must pass, and what a failure of each says.
export const JOBS = {
  'test / test': 'Its unit tests fail',
  'test / package': 'The npm package does not install or load',
  'conformance / dax-sql': "An answer of the suite is no longer Power BI's",
  'conformance / plan': 'The optimized plan gives another answer, or holds what a plan may not',
  'conformance / substrait': 'A plan does not survive Substrait',
  'conformance / agree': 'The compiler disagrees with itself on random queries',
  'conformance / legs (orphans)': 'An answer changes when the host says which keys are missing',
  'conformance / legs (unordered)': 'An answer depends on the order DuckDB returns rows in',
  'conformance / legs (import)': "An answer is no longer a Power BI Import model's",
  'speed / bench': 'The suite is slower',
  'large data': 'On TPC-DS at SF1 a query now fails, or takes more than twice as long',
  'ossie / ossie': "The Ossie files it writes fail Ossie's own checks",
  'ossie-queries / queries': "Ossie's queries fail",
  'formal / formal': 'A pass changes the meaning of a plan',
  compare: null,
};
// Checks that read another project's main: where main fails too, that project has moved.
export const UPSTREAM = {
  'ossie / ossie': 'ossie-main / ossie', 'ossie-queries / queries': 'ossie-queries-main / queries', 'conformance / substrait': 'substrait-main / substrait',
};
const FAILED = new Set(['failure', 'timed_out']);

// What to ask Power BI: the pull request's new queries, on both kinds of model, and the random
// queries whose answer it changes.
export const CAPS = { added: 200, random: 60 };
const MODES = ['directlake', 'import'];
export function questions({ facts, added = [] }) {
  const of = (q, semantics, key) => ({ key, model: q.model, dax: q.ask ?? q.dax, roles: q.roles ?? null, semantics });
  return [
    ...added.filter(q => !q.refused).slice(0, CAPS.added).flatMap(q => MODES.map(m => of(q, m, `added|${m}|${q.key}`))),
    ...(facts?.random?.changed ?? []).slice(0, CAPS.random).map((q, i) => of(q, q.semantics, `random|${i}`)).filter((_, i) => !facts.random.changed[i].refused),
  ];
}

const name = m => (m === 'import' ? 'Import' : 'Direct Lake');
const line = s => String(s ?? '').split('\n')[0].slice(0, 300);
const holds = (q, g, a) => outcome({ dax: q.dax, hash: '', expect: q.expect ?? null }, { ...g, hash: '' }, a);

export function verdict({ files, isolation = [], jobs, facts, added = [], powerbi = null, accepted = false, stale = false }) {
  const kinds = classify(files), reasons = [], notes = [], proofs = [];
  const say = (kind, text, items = []) => reasons.push({ kind, text, items });

  if (stale) say('wait', 'main has changed since this was tested: press "Update branch"');
  if (kinds.owner.length) say('owner', 'It changes files the checks themselves rest on, or that no check reads', kinds.owner);
  if (isolation.length) say('owner', 'The compiler reaches outside itself, which it never needs to', isolation);

  if (!kinds.code.length && !kinds.tests.length && !kinds.queries.length && !kinds.owner.length) notes.push('Only text changed: nothing to test.');
  else {
    const waiting = [];
    for (const [job, broken] of Object.entries(JOBS)) {
      const r = jobs?.[job];
      if (r === 'success') continue;
      if (!FAILED.has(r) || !broken) waiting.push(r ? `${job} (${r})` : job);
      else if (FAILED.has(jobs[UPSTREAM[job]])) notes.push(`${job} fails on main too: the project it follows has moved, not this pull request.`);
      else say('broken', broken, [`the job \`${job}\``]);
    }
    if (waiting.length) say('wait', 'Checks with no result', waiting);
    if (facts) compare();
    else if (!waiting.length) say('wait', 'The comparison with main left no result');
  }

  function compare() {
    const { contract = {}, tests = {}, random = {}, unreached = [], engines = {} } = facts;
    if (contract.removed?.length) say('broken', 'It takes away or changes part of the public API', contract.removed);
    if (contract.added?.length) say('owner', 'It adds to the public API, which is then there to keep', contract.added);
    if (tests.promises?.length) say('owner', "Tests main has today fail on its code: it changes something main promised", tests.promises);

    const refused = added.filter(q => q.refused), mine = added.filter(q => !q.refused).slice(0, CAPS.added);
    if (refused.length) say('unproven', 'New queries that cannot be sent to Power BI', refused.map(q => `${q.key}: ${q.refused}`));
    if (added.length - refused.length > mine.length) say('unproven', `More than ${CAPS.added} new queries: split the pull request`);

    const asked = questions({ facts, added });
    const silent = asked.filter(q => !powerbi?.[q.key] || powerbi[q.key].unanswered);
    if (silent.length && !powerbi) say('wait', `Power BI has not been asked yet (${asked.length} questions)`);
    else if (silent.length) say('wait', 'Power BI did not answer; it is asked again by itself', [...new Set(silent.map(q => line(powerbi[q.key]?.unanswered ?? 'no answer')))].slice(0, 3));
    const answer = key => { const g = powerbi?.[key]; return g && !g.unanswered ? g : null; };

    // Its new queries: Power BI's answer, however the SQL is made. One main gets wrong is a proof.
    const answers = new Map((facts.added ?? []).map(q => [q.key, q]));
    const wrong = { directlake: [], import: [] };
    for (const q of mine) for (const m of MODES) {
      const g = answer(`added|${m}|${q.key}`), a = answers.get(q.key)?.[m];
      if (!g) continue;
      // (An Import model may reject what Direct Lake answers: the query is sound, its error an answer.)
      const held = m === 'import' ? { ...q, expect: 'error' } : q;
      const bad = a ? Object.entries(a.pr).map(([leg, x]) => [leg, holds(held, g, x)]).filter(([, o]) => !o.match) : [['no answer', {}]];
      if (bad.length) wrong[m].push(`${q.key} (${name(m)}, ${bad.map(([leg]) => leg).join(', ')}): ${line(bad[0][1].detail)}`);
      else if (!holds(held, g, a.main).match) proofs.push(`${q.key} (${name(m)})`);
    }
    if (wrong.directlake.length) say('broken', 'Its own new queries are not answered as Power BI answers them', wrong.directlake);
    if (wrong.import.length) say('unproven', 'Its new queries are not answered as a Power BI Import model answers them', wrong.import);

    // The random queries it changes: who is right? (One Power BI rejects: its error is the answer.)
    const lost = [];
    let neither = 0;
    (random.changed ?? []).slice(0, CAPS.random).forEach((q, i) => {
      const g = answer(`random|${i}`);
      if (!g) return;
      const pr = holds({ ...q, expect: 'error' }, g, q.pr), main = holds({ ...q, expect: 'error' }, g, q.main);
      if (pr.match && !main.match) proofs.push(`a random query on ${q.model} (${name(q.semantics)}): \`${q.dax.replace(/\s+/g, ' ').slice(0, 160)}\``);
      else if (main.match && !pr.match) lost.push(`${q.model} (${name(q.semantics)}): \`${q.dax.replace(/\s+/g, ' ').slice(0, 200)}\`: ${line(pr.detail)}`);
      else if (!pr.match) neither++;
    });
    if (lost.length) say('broken', 'On random queries Power BI agrees with main, not with it', lost);
    if (neither) notes.push(`${neither} random queries change where main was wrong already, and are still wrong.`);
    if (random.total > CAPS.random) notes.push(`${random.total} of ${random.asked} random queries change; ${CAPS.random} of them were asked.`);

    // A change of behavior needs Power BI's word.
    const changed = [...(tests.behavior ?? []).map(t => `a new test that fails on main: ${t}`), ...(random.total ? [`${random.total} random queries answered otherwise`] : [])];
    if (changed.length && !proofs.length && !silent.length) {
      if (kinds.code.some(isQueryCode)) say('unproven', 'It changes what the compiler answers, and no Power BI answer shows the new one is right. It needs a query in conformance/queries that main gets wrong', changed);
      else say('owner', "It changes behavior no Power BI query can show (a model format, a view, another engine's SQL): only its own tests speak for it", changed);
    }
    const at = u => `${u.file}:${u.line} \`${u.text.trim().slice(0, 120)}\``;
    const dark = unreached.filter(u => isQueryCode(u.file)), untested = unreached.filter(u => !isQueryCode(u.file));
    if (dark.length) say('unproven', 'New lines that no query with a known answer runs', dark.map(at));
    if (untested.length) say('unproven', 'New lines that no test runs', untested.map(at));
    const others = Object.entries(engines.changed ?? {}).filter(([, n]) => n);
    if (others.length) notes.push(`The SQL for other engines changes too, and was not run there: ${others.map(([k, n]) => `${k} ${n}`).join(', ')} of ${engines.sampled} queries.`);
  }

  const has = (...ks) => reasons.some(r => ks.includes(r.kind));
  const asks = has('unproven', 'owner');
  const [state, title] = has('broken') ? ['failure', 'Do not merge: it breaks something']
    : stale ? ['pending', 'Waiting: press "Update branch"']
      : asks && !accepted ? ['failure', has('unproven') ? 'Not proven safe' : 'Your call: the checks cannot judge part of this']
        : has('wait') ? ['pending', 'Waiting for results']
          : ['success', asks ? 'Safe to merge, with what you accepted' : 'Safe to merge'];
  return { state, title, reasons, notes, proofs };
}

// The verdict as the pull request's comment; `state` is kept in it for the next run (sweep.mjs).
const HEAD = { broken: 'Broken', unproven: 'Not proven', owner: 'For the owner to decide', wait: 'Waiting' };
export function comment(v, { accepted = false, state = {} } = {}) {
  const list = items => [...items.slice(0, 12).map(x => `- ${x}`), ...(items.length > 12 ? [`- and ${items.length - 12} more`] : [])];
  const out = [`<!-- pr-verdict ${JSON.stringify(state)} -->`, `### ${{ success: '🟢', failure: '🔴', pending: '🟡' }[v.state]} ${v.title}`, ''];
  for (const kind of Object.keys(HEAD)) {
    const rs = v.reasons.filter(r => r.kind === kind);
    if (!rs.length) continue;
    out.push(`**${HEAD[kind]}${accepted && (kind === 'unproven' || kind === 'owner') ? ' (accepted)' : ''}**`, '');
    for (const r of rs) out.push(`${r.text}${r.items.length ? ':' : '.'}`, ...(r.items.length ? ['', ...list(r.items)] : []), '');
  }
  if (v.proofs.length) out.push(`**Power BI confirms the change** on ${v.proofs.length} ${v.proofs.length === 1 ? 'query' : 'queries'} main gets wrong:`, '', ...list(v.proofs), '');
  for (const n of v.notes) out.push(n, '');
  if (v.state === 'failure' && !v.reasons.some(r => r.kind === 'broken')) out.push('Owner: the label `accepted` lets this through as it is. A new push removes it.', '');
  out.push('What each reason means and how to fix it: [CONTRIBUTING.md](https://github.com/djouallah/dax-sql/blob/main/CONTRIBUTING.md).');
  return out.join('\n');
}

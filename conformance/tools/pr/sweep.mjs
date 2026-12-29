// pr-verdict.yml's work, and pr-selftest.yml's: from the open pull requests to a verdict on each. It
// runs on main, with main's code; what comes from a pull request (its files, what its checks found) is
// text, read and never run.
//   collect <dir>            every open pull request whose checks have ended and whose verdict is not
//                            final: <dir>/collected.json, and what to ask Power BI, <dir>/questions.json
//   judge <dir>              with Power BI's answers (<dir>/powerbi.json, when it gave them): the verdicts,
//                            and the goldens of the green ones' new queries (put_goldens.py)
//   post <dir>               the comment and the `PR verdict` status of each
//   replays <dir> <facts>    in place of collect: the changes pr-selftest.yml made (REPLAYS)
//   expected <dir>           in place of post: each as selftest.mjs wants it, or this fails
// What is kept between runs is in the comment itself: which run of the checks it judged, with which
// label, and the run that asked Power BI, whose answers are read again rather than asked again.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { createCompiler } from '../../../src/index.js';
import { tmslToModel } from '../../../formats/tmsl.js';
import { loadQueries, modelDir, readBim } from '../suite.mjs';
import { parseAnswer, stringifyAnswer } from '../answers.mjs';
import { acceptedBy, classify, isolation, parseQueryPath, question, resultOf } from './rules.mjs';
import { comment, questions, verdict } from './verdict.mjs';
import { CHANGES } from './selftest.mjs';

const { GITHUB_REPOSITORY: REPO = 'djouallah/dax-sql', GH_TOKEN, GITHUB_RUN_ID: RUN, GITHUB_EVENT_NAME: EVENT } = process.env;
const [command, dir, from] = process.argv.slice(2);
const MARK = '<!-- pr-verdict ';
const AGAIN = 50 * 60e3;   // Power BI is not asked again sooner, when it did not answer.

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const show = (rev, file) => { const r = spawnSync('git', ['show', `${rev}:${file}`], { encoding: 'utf8', maxBuffer: 1 << 28 }); return r.status === 0 ? r.stdout : null; };
const output = o => { for (const [k, v] of Object.entries(o)) { console.log(`${k}: ${v}`); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${k}=${v}\n`); } };
const read = f => (existsSync(f) ? parseAnswer(readFileSync(f, 'utf8')) : null);
const write = (f, v) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, stringifyAnswer(v)); };

async function api(path, { method = 'GET', body } = {}) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, { method, body: body && JSON.stringify(body),
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${GH_TOKEN}`, 'X-GitHub-Api-Version': '2022-11-28' } });
  if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.status === 204 || method === 'POST' && r.status === 201 && path.endsWith('rerun-failed-jobs') ? null : r.json();
}
async function all(path, key) {
  const out = [];
  for (let page = 1; ; page++) {
    const got = await api(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`), list = key ? got[key] : got;
    out.push(...list);
    if (list.length < 100) return out;
  }
}
// An artifact's file, or null: gone, or never written.
function artifact(run, name, file) {
  const to = mkdtempSync(join(tmpdir(), 'pr-'));
  const r = spawnSync('gh', ['run', 'download', String(run), '-R', REPO, '-n', name, '-D', to], { encoding: 'utf8' });
  const got = r.status === 0 ? read(join(to, file)) : null;
  rmSync(to, { recursive: true, force: true });
  return got;
}

// --- its new queries, as main reads them -------------------------------------------------------------

const compilers = new Map();
// A model's roles, and a SELECT as the DAX it stands for.
const model = m => {
  if (!compilers.has(m)) { const bim = readBim(m); compilers.set(m, { roles: new Set((bim.model.roles ?? []).map(r => r.name)), compiler: createCompiler(tmslToModel(bim)) }); }
  return compilers.get(m);
};
// Why a query is not asked, or null: its model, its roles, its text (rules.mjs).
const why = q => {
  if (!/^[\w-]+$/.test(q.model) || !existsSync(join(modelDir(q.model), 'model.bim'))) return `no model ${q.model} on main`;
  if ((q.roles ?? []).some(r => !model(q.model).roles.has(r))) return 'a role the model does not have';
  return question(q.ask ?? q.dax);
};
// Its files put in place for as long as the suite is read, so that each has the hash its golden needs.
function newQueries(paths, text) {
  const put = paths.filter(p => !existsSync(p) && existsSync(join(modelDir(parseQueryPath(p).model), 'model.bim')));
  for (const p of put) { mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, text(p)); }
  const keyOf = p => { const { model: m, family, id } = parseQueryPath(p); return `${m}/${family}/${id}`; };
  const suite = new Map();
  try { for (const m of new Set(put.map(p => parseQueryPath(p).model))) for (const q of loadQueries({ model: m })) suite.set(`${q.model}/${q.family}/${q.id}`, q); } finally { for (const p of put) rmSync(p); }
  return paths.map(p => {
    const key = keyOf(p), q = suite.get(key);
    if (!put.includes(p) || !q) return { key, dax: '', refused: existsSync(p) ? 'main has a query of this name already' : 'no such model on main' };
    const out = { key, model: q.model, family: q.family, id: q.id, dax: q.dax, roles: q.roles, expect: q.expect, hash: q.hash };
    if (q.sql) {
      try { const { dax, limit, offset } = model(q.model).compiler.sqlToDax(q.dax); if (limit != null || offset != null) return { ...out, refused: 'a SELECT with a LIMIT or OFFSET: DAX has none' }; out.ask = dax; } catch (e) { return { ...out, refused: `main cannot read this SELECT: ${e.message.split('\n')[0]}` }; }
    }
    const refused = why(out);
    return refused ? { ...out, refused } : out;
  });
}
// What its checks found is the pull request's word: its random queries are checked as any other.
const checked = facts => {
  if (facts?.random?.changed) facts.random.changed = facts.random.changed.map(q => { const refused = ['directlake', 'import'].includes(q.semantics) ? why(q) : 'no such kind of model'; return refused ? { ...q, refused } : q; });
  return facts;
};

// --- collect ----------------------------------------------------------------------------------------

// The label `accepted`: the owner's own, and put on after these checks began. One from before was for
// another version of the pull request: it is taken off (post).
async function acceptance(pr, run) {
  if (!pr.labels.some(l => l.name === 'accepted')) return {};
  const put = (await all(`issues/${pr.number}/events`)).filter(e => e.event === 'labeled' && e.label?.name === 'accepted').at(-1);
  return acceptedBy(put, run) ? { accepted: true } : { expired: true };
}

async function collect() {
  const prs = [], ask = [];
  for (const pr of await all('pulls?state=open&base=main')) {
    const { number, head: { sha: head } } = pr;
    const run = (await api(`actions/workflows/pr.yml/runs?event=pull_request&head_sha=${head}&per_page=1`)).workflow_runs[0];
    if (!run || run.status !== 'completed' || run.conclusion === 'action_required') { console.log(`#${number}: its checks have not ended`); continue; }
    const said = (await all(`issues/${number}/comments`)).find(c => c.user.login === 'github-actions[bot]' && c.body.startsWith(MARK));
    let was = {};
    try { was = JSON.parse(said.body.slice(MARK.length, said.body.indexOf(' -->'))); } catch { /* none yet */ }
    const key = `${run.id}.${run.run_attempt}`, { accepted = false, expired = false } = await acceptance(pr, run);
    const same = was.head === head && was.key === key;

    git('fetch', '-q', 'origin', `refs/pull/${number}/head`);
    const facts = checked(artifact(run.id, 'facts-pr', 'facts.json'));
    // Main as it was tested with, and main now: another compiler, suite or model, another answer.
    const TESTED = ['src', 'formats', 'conformance/queries', 'conformance/models', 'conformance/runner', 'package-lock.json'];
    const stale = !!facts && spawnSync('git', ['diff', '--quiet', facts.base, 'origin/main', '--', ...TESTED]).status !== 0;
    if (same && was.accepted === accepted && was.stale === stale && (was.done || (EVENT !== 'workflow_dispatch' && Date.now() - was.at < AGAIN))) { console.log(`#${number}: judged already (${was.state})`); continue; }

    const files = (await all(`pulls/${number}/files`)).map(({ filename, status, previous_filename }) => ({ filename, status, previous_filename }));
    const { changed_files: count } = await api(`pulls/${number}`);
    if (files.length < count) files.push({ filename: `${count - files.length} files past the ${files.length} GitHub lists`, status: 'modified' });
    const kinds = classify(files), code = kinds.code.filter(f => show(head, f) !== null);
    const entry = {
      number, head, key, accepted, expired, stale, files, facts, comment: said?.id ?? null, answers: same ? was.answers ?? null : null,
      isolation: isolation(Object.fromEntries(code.map(f => [f, show(head, f)])), Object.fromEntries(code.map(f => [f, show('origin/main', f) ?? '']))),
      added: newQueries(kinds.queries, p => show(head, p) ?? ''),
      jobs: Object.fromEntries((await all(`actions/runs/${run.id}/jobs?filter=latest`, 'jobs')).map(j => [j.name, resultOf(j)])),
    };
    // A check that never began is begun again, twice at most: its end starts the next sweep.
    if (Object.values(entry.jobs).includes('setup failed') && run.run_attempt < 3) {
      await api(`actions/runs/${run.id}/rerun-failed-jobs`, { method: 'POST' });
      console.log(`#${number}: a check could not be set up: run again`);
      continue;
    }
    if (entry.answers) entry.powerbi = artifact(entry.answers, 'powerbi', 'powerbi.json');
    wanted(entry, `${number}`, ask);
    prs.push(entry);
  }
  write(join(dir, 'collected.json'), prs);
  write(join(dir, 'questions.json'), ask);
  output({ prs: prs.length, questions: ask.length });
}
// Its questions, where the answer could make it green: Power BI costs, the other checks do not.
function wanted(entry, id, ask) {
  const known = answersOf(entry, id), broken = verdict({ ...entry, powerbi: known }).reasons.some(r => r.kind === 'broken');
  const every = questions(entry);
  entry.asked = !broken && !entry.stale && every.some(q => !known?.[q.key] || known[q.key].unanswered);
  if (entry.asked) ask.push(...every.map(q => ({ ...q, key: `${id}|${q.key}` })));
}
const answersOf = (entry, id, more = {}) => {
  const got = { ...entry.powerbi, ...more }, own = Object.entries(got).filter(([k]) => k.startsWith(`${id}|`)).map(([k, v]) => [k.slice(id.length + 1), v]);
  return own.length ? Object.fromEntries(own) : null;
};

// --- the changes pr-selftest.yml made ---------------------------------------------------------------

async function replays() {
  const jobs = await all(`actions/runs/${RUN}/jobs?filter=latest`, 'jobs'), prs = [], ask = [];
  for (const name of JSON.parse(process.env.REPLAYS)) {
    const facts = checked(read(join(from, `facts-${name}`, 'facts.json'))), prefix = `replay (${name}) / `;
    const own = Object.fromEntries(jobs.filter(j => j.name.startsWith(prefix)).map(j => [j.name.slice(prefix.length), resultOf(j)]));
    const { files = CHANGES[name] && !facts ? [{ filename: 'README.md', status: 'modified' }] : [], now = {}, was = {} } = facts?.replay ?? {};
    const kinds = classify(files), only = o => Object.fromEntries(kinds.code.map(f => [f, o[f] ?? '']));
    // (Only text: pr.yml runs nothing, and says so by skipping compare.)
    const entry = { number: name, head: name, key: RUN, files: facts ? files : own.compare === 'skipped' ? files : [{ filename: 'src/unknown.js', status: 'modified' }], facts, jobs: own,
      isolation: isolation(only(now), only(was)), added: newQueries(kinds.queries, p => now[p]) };
    wanted(entry, name, ask);
    prs.push(entry);
  }
  write(join(dir, 'collected.json'), prs);
  write(join(dir, 'questions.json'), ask);
  output({ prs: prs.length, questions: ask.length });
}

// --- judge ------------------------------------------------------------------------------------------

function judge() {
  const answers = read(join(dir, 'powerbi.json')), goldens = [];
  const prs = read(join(dir, 'collected.json')).map(pr => {
    const id = `${pr.number}`;
    let powerbi = answersOf(pr, id, answers ?? {});
    // (Asked, and no answer came back: the capacity paused, the login refused.)
    if (pr.asked && !powerbi) powerbi = Object.fromEntries(questions(pr).map(q => [q.key, { unanswered: 'it could not be reached' }]));
    const v = verdict({ ...pr, powerbi });
    const silent = pr.asked && questions(pr).some(q => !powerbi[q.key] || powerbi[q.key].unanswered);
    if (v.state === 'success') for (const q of pr.added) for (const [m, to] of [['directlake', 'golden'], ['import', 'golden-import']]) {
      goldens.push({ dir: to, model: q.model, family: q.family, id: q.id, golden: { hash: q.hash, pr: pr.number, ...powerbi[`added|${m}|${q.key}`] } });
    }
    const state = { head: pr.head, key: pr.key, accepted: !!pr.accepted, stale: !!pr.stale, state: v.state, done: !silent, at: Date.now(), answers: pr.asked && answers ? RUN : pr.answers ?? null };
    return { number: pr.number, head: pr.head, expired: pr.expired, comment: pr.comment, goldens: v.state === 'success' && pr.added.length > 0, state, v, text: comment(v, { accepted: pr.accepted, state }) };
  });
  write(join(dir, 'verdicts.json'), prs);
  if (goldens.length) write(join(dir, 'goldens.json'), goldens);
  for (const p of prs) say(`## ${typeof p.number === 'number' ? `#${p.number}` : p.number}\n\n${p.text}\n`);
}
const say = text => { console.log(text); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`); };

async function post() {
  const lost = process.env.GOLDENS && process.env.GOLDENS !== 'success';
  for (const p of read(join(dir, 'verdicts.json'))) {
    // Green, but main would not be after the merge: Power BI's answers did not get there.
    if (p.goldens && lost) Object.assign(p, { v: { ...p.v, state: 'pending', title: "Waiting: Power BI's answers did not reach main yet" }, state: { ...p.state, done: false, state: 'pending' } });
    if (p.expired) await api(`issues/${p.number}/labels/accepted`, { method: 'DELETE' });
    const body = comment(p.v, { accepted: p.state.accepted, state: p.state });
    const c = p.comment ? await api(`issues/comments/${p.comment}`, { method: 'PATCH', body: { body } }) : await api(`issues/${p.number}/comments`, { method: 'POST', body: { body } });
    await api(`statuses/${p.head}`, { method: 'POST', body: { state: p.v.state, context: 'PR verdict', description: p.v.title.slice(0, 140), target_url: c.html_url } });
    console.log(`#${p.number}: ${p.v.state}, ${p.v.title}`);
  }
}

function expected() {
  const rows = read(join(dir, 'verdicts.json')).map(({ number: name, v }) => {
    // (Unproven and the owner's are one here: red until accepted.)
    const kind = k => (k === 'unproven' ? 'owner' : k), c = CHANGES[name] && { ...CHANGES[name], want: kind(CHANGES[name].want) };
    const worst = kind(['broken', 'unproven', 'owner', 'wait'].find(k => v.reasons.some(r => r.kind === k)) ?? v.state);
    const texts = v.reasons.map(r => r.text), ok = !!c && worst === c.want && (c.want === 'success' || texts.some(t => c.why.test(t)));
    return { name, ok, worst, want: c?.want, texts };
  });
  say(['### The gate on changes made on purpose', '', '| change | it says | it should | |', '|---|---|---|---|',
    ...rows.map(r => `| ${r.name} | ${r.worst} | ${r.want} | ${r.ok ? '' : '**wrong**: '}${r.texts.join('; ')} |`)].join('\n'));
  if (!rows.length || rows.some(r => !r.ok)) process.exit(1);
}

await ({ collect, judge, post, replays, expected })[command]();

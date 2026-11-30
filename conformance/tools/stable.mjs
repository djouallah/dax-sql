// Moves the `stable` branch to a commit of main that CI vouches for, so that a project depending
// on dax-sql can follow `stable` rather than main. The commit moves stable when:
//   - its Test and Ossie runs (on the push) succeeded;
//   - its Conformance run's substrait and agree jobs succeeded;
//   - its suite on DuckDB (the dax-sql job's report) loses no query the commit stable is at
//     matched, and matches at least as many;
//   - it is a descendant of stable (stable only moves forward).
//
//   GH_TOKEN=... GITHUB_REPOSITORY=owner/repo node conformance/tools/stable.mjs <sha> <conformance run id>
import { execFileSync } from 'node:child_process';
import { appendFileSync, mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [sha, runId] = process.argv.slice(2);
const repo = process.env.GITHUB_REPOSITORY;
const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 1 << 28 });
const api = path => JSON.parse(gh('api', path));
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const say = text => {
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
};
const stop = why => { say(`stable stays: ${why}`); process.exit(0); };

// The runs of a workflow on a commit, the push's.
const runsOf = (commit, workflow) => api(`repos/${repo}/actions/runs?head_sha=${commit}&event=push&per_page=100`).workflow_runs.filter(r => r.name === workflow);

// Test and Ossie: waited for (they may still run when Conformance ends), up to 40 minutes.
for (const w of ['Test', 'Ossie']) {
  let run;
  for (let i = 0; i < 80; i++) {
    run = runsOf(sha, w).sort((a, b) => b.run_attempt - a.run_attempt)[0];
    if (run?.status === 'completed') break;
    execFileSync('sleep', ['30']);
  }
  if (!run) stop(`no ${w} run on ${sha.slice(0, 7)}`);
  if (run.conclusion !== 'success') stop(`${w} ${run.conclusion ?? run.status} on ${sha.slice(0, 7)} (${run.html_url})`);
}

const jobs = api(`repos/${repo}/actions/runs/${runId}/jobs?per_page=100`).jobs;
for (const j of ['substrait', 'agree']) {
  const job = jobs.find(x => x.name === j);
  if (job?.conclusion !== 'success') stop(`Conformance's ${j} job ${job?.conclusion ?? 'missing'} on ${sha.slice(0, 7)}`);
}

// A Conformance run's suite report: { id: outcome }.
function report(id) {
  const dir = mkdtempSync(join(tmpdir(), 'report-'));
  try { gh('run', 'download', String(id), '-R', repo, '-n', 'dax-sql-report', '-D', dir); } catch { return null; }
  const file = join(dir, 'dax-sql.json');
  if (!existsSync(file)) return null;
  const rows = JSON.parse(readFileSync(file, 'utf8'));
  return new Map((Array.isArray(rows) ? rows : rows.queries ?? rows.results ?? []).map(q => [q.id, q.outcome]));
}
const now = report(runId);
if (!now) stop(`no suite report in Conformance run ${runId}`);
const count = r => [...r.values()].filter(o => o === 'match').length;

let stable = null;
try { stable = git('rev-parse', 'origin/stable'); } catch { /* none yet */ }
if (stable) {
  if (stable === sha) stop('already there');
  try { git('merge-base', '--is-ancestor', stable, sha); } catch { stop(`${sha.slice(0, 7)} is not a descendant of stable ${stable.slice(0, 7)}`); }
  const at = runsOf(stable, 'Conformance').filter(r => r.status === 'completed').map(r => report(r.id)).find(Boolean);
  if (at) {
    const lost = [...at].filter(([id, o]) => o === 'match' && now.get(id) !== 'match').map(([id]) => id);
    if (lost.length) stop(`${lost.length} quer${lost.length === 1 ? 'y' : 'ies'} matched at ${stable.slice(0, 7)} and not at ${sha.slice(0, 7)}:\n${lost.map(id => `- ${id}`).join('\n')}`);
    if (count(now) < count(at)) stop(`${count(now)} match, fewer than stable's ${count(at)}`);
  }
}

git('push', 'origin', `${sha}:refs/heads/stable`);
say(`stable moves to ${sha.slice(0, 7)}: Test and Ossie green, DuckDB ${count(now)} of ${now.size} matching${stable ? `, nothing lost since ${stable.slice(0, 7)}` : ''}`);

// docs/data/reports.json, the data behind the site's Bugs tab: each issue docs/data/bugs.json lists,
// under its engine, as GitHub knows it: its title, who opened it and when, and whether it was
// fixed (closed as completed), is open, or was closed otherwise (not planned, a duplicate).
//   node conformance/tools/reports.mjs [bugs.json] [reports.json]
// GITHUB_TOKEN (CI) reads the REST API; without it, the gh CLI does.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [src = 'docs/data/bugs.json', target = 'docs/data/reports.json'] = process.argv.slice(2);
const list = JSON.parse(readFileSync(src, 'utf8'));

async function issue(repo, n) {
  const path = `repos/${repo}/issues/${n}`;
  if (process.env.GITHUB_TOKEN) {
    const r = await fetch(`https://api.github.com/${path}`, {
      headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'dax-sql-reports' },
    });
    if (!r.ok) throw new Error(`${repo}#${n}: GitHub ${r.status}`);
    return r.json();
  }
  return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8' }));
}

const items = [];
for (const { name, issues } of list.engines) {
  for (const id of issues) {
    const [repo, n] = id.split('#');
    const g = await issue(repo, n);
    const state = g.state === 'open' ? 'open' : g.state_reason === 'completed' ? 'fixed' : 'closed';
    items.push({
      engine: name, id, kind: g.pull_request ? 'pr' : 'issue', url: g.html_url, title: g.title, author: g.user?.login ?? null,
      opened: g.created_at.slice(0, 10), closed: g.closed_at ? g.closed_at.slice(0, 10) : null, state,
      ...(state === 'closed' ? { note: `closed: ${g.state_reason ?? 'not fixed'}` } : {}),
    });
  }
}
writeFileSync(target, `${JSON.stringify({ reporter: list.reporter, updated: new Date().toISOString().slice(0, 19) + 'Z', items }, null, 1)}\n`);
console.log(`${items.length} reports: ${items.filter(i => i.state === 'fixed').length} fixed, ${items.filter(i => i.state === 'open').length} open`);

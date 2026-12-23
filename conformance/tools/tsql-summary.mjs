import { execFileSync } from 'node:child_process';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function outcomes({ queries, total }) {
  if (!Array.isArray(queries) || !queries.length) return null;
  const map = new Map();
  let matches = 0;
  for (const { id, outcome } of queries) {
    if (!id || !['match', 'notMatch'].includes(outcome) || map.has(id)) return null;
    map.set(id, outcome);
    if (outcome === 'match') matches++;
  }
  return total?.match === matches && total.notMatch === map.size - matches ? map : null;
}

export function changes(before, after) {
  const groups = { Regressions: [], Recovered: [], 'Still missing': [], Added: [], Removed: [] };
  for (const [id, result] of after) {
    if (!before.has(id)) groups.Added.push(`${id} (${result})`);
    else if (before.get(id) !== result) groups[result === 'match' ? 'Recovered' : 'Regressions'].push(id);
    else if (result === 'notMatch') groups['Still missing'].push(id);
  }
  for (const id of before.keys()) if (!after.has(id)) groups.Removed.push(id);
  return groups;
}

function summary() {
  const { RUNNER_TEMP, GITHUB_REF_NAME, GITHUB_RUN_ID } = process.env;
  const read = dir => {
    const path = join(dir, 'tsql.json');
    return existsSync(path) && outcomes(JSON.parse(readFileSync(path, 'utf8')));
  };
  const current = read(RUNNER_TEMP);
  if (!current) return 'Current report missing or incomplete.';
  const gh = (...args) => execFileSync('gh', args, { encoding: 'utf8' });
  const runs = JSON.parse(gh('run', 'list', '-w', 'tsql.yml', '-b', GITHUB_REF_NAME, '--status', 'completed',
    '--json', 'databaseId,conclusion,url'));
  for (const { databaseId, conclusion, url } of runs) {
    if (databaseId >= Number(GITHUB_RUN_ID) || !['success', 'failure'].includes(conclusion)) continue;
    const dir = join(RUNNER_TEMP, `previous-${databaseId}`);
    let previous;
    try {
      gh('run', 'download', String(databaseId), '-n', 'tsql-report', '-D', dir);
      previous = read(dir);
    } catch (error) {
      console.warn(`::warning::Cannot read report ${databaseId}: ${error.message.split('\n')[0]}`);
      continue;
    }
    if (!previous) {
      console.warn(`::warning::Missing or incomplete report ${databaseId}`);
      continue;
    }
    const lines = [`Compared with [run ${databaseId}](${url})`];
    for (const [label, ids] of Object.entries(changes(previous, current))) {
      lines.push(`#### ${label}: ${ids.length}`, ...ids.map(id => `- \`${id}\``));
    }
    return lines.join('\n');
  }
  return 'No complete baseline available among the last 20 completed runs on this branch.';
}

if (import.meta.main) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### Fabric conformance changes\n\n${summary()}\n`);

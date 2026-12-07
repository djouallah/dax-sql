// How far the SQL written by hand (engines/hand) covers the suite: per model, the queries Power BI
// answers (a golden with no error), the hand-written files for them, and those whose answer is
// Power BI's (runner/run.mjs's report of the hand adapter); the files whose answer is not, listed.
//   node tools/hand-coverage.mjs <hand report.json>
import { appendFileSync, existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const report = existsSync(process.argv[2] ?? '') ? JSON.parse(readFileSync(process.argv[2], 'utf8')).queries : [];
const outcome = new Map(report.map(q => [q.id, q]));
const rows = [], wrong = [];
for (const model of readdirSync(join(root, 'golden')).sort()) {
  let answered = 0, files = 0, match = 0;
  for (const f of readdirSync(join(root, 'golden', model)).filter(x => x.endsWith('.json'))) {
    const family = f.slice(0, -5);
    // A probe's golden (suite.mjs) answers no query of the suite.
    if (!existsSync(join(root, 'queries', model, family))) continue;
    for (const [key, g] of Object.entries(JSON.parse(readFileSync(join(root, 'golden', model, f), 'utf8')))) {
      if (g.error) continue;
      const id = `${model}/${family}/${key}`;
      answered++;
      if (!existsSync(join(root, 'engines/hand', `${id}.sql`))) continue;
      files++;
      const o = outcome.get(id);
      if (o?.outcome === 'match') match++;
      else wrong.push(`| ${id} | ${String(o?.detail ?? 'not run').split('\n')[0].replaceAll('|', '\\|').slice(0, 200)} |`);
    }
  }
  rows.push({ model, answered, files, match });
}
const t = k => rows.reduce((a, r) => a + r[k], 0);
const text = [
  `### SQL written by hand: ${t('match')} of ${t('answered')} queries Power BI answers`, '',
  '| model | Power BI answers | hand-written | the same as Power BI |', '|---|---|---|---|',
  ...rows.map(r => `| ${r.model} | ${r.answered} | ${r.files} | ${r.match} |`), '',
  ...(wrong.length ? [`#### Hand-written, not Power BI's answer: ${wrong.length}`, '', '| query | |', '|---|---|', ...wrong.slice(0, 200), ''] : []),
].join('\n');
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);

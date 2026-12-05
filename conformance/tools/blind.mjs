// A blind round's score (blind.yml): dax-sql on random queries nobody has seen, held to Power BI's
// answers before anyone looks at them. The suite says dax-sql matches the queries it was fixed
// against; this says whether it matches the next ones. A first-contact rate far below the suite's
// is rules fitted to cases, not DAX's.
//   node conformance/tools/blind.mjs <family> <report.json> <answers.json> <seed> <commit>
// Appends one row a model to blind/history.jsonl, prints the table, and puts `expect: error` on
// each query Power BI rejects (the suite asks it of them; Power BI is asked them again after).
// A query Power BI rejects counts as a match when dax-sql rejects it too, as in the suite.
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadQueries, loadGoldens } from './suite.mjs';

const [family, reportFile, answersFile, seed, commit] = process.argv.slice(2);
if (!commit) throw new Error('usage: node conformance/tools/blind.mjs <family> <report.json> <answers.json> <seed> <commit>');
const report = new Map(JSON.parse(readFileSync(reportFile, 'utf8')).queries.map(q => [q.id, q.outcome]));
const answers = JSON.parse(readFileSync(answersFile, 'utf8'));
const queries = loadQueries().filter(q => q.family === family);
if (!queries.length) throw new Error(`no queries in family ${family}`);

const date = new Date().toISOString().slice(0, 10);
const rows = [];
for (const model of [...new Set(queries.map(q => q.model))].sort()) {
  const goldens = loadGoldens(model, family);
  const row = { date, family, seed: Number(seed), commit, model, n: 0, match: 0, notMatch: 0, rejected: 0, noAnswer: 0 };
  for (const q of queries.filter(x => x.model === model)) {
    const key = `${q.model}/${q.family}/${q.id}`, g = goldens[q.id];
    row.n++;
    if (!g || g.hash !== q.hash) { row.noAnswer++; continue; }
    if (g.error) {
      row.rejected++;
      if (answers[key]?.error) row.match++; else row.notMatch++;
      const file = join(ROOT, 'queries', q.model, q.family, `${q.id}.dax`);
      writeFileSync(file, `// expect: error\n${q.dax}`);
      continue;
    }
    if (report.get(key) === 'match') row.match++; else row.notMatch++;
  }
  row.rate = row.n - row.noAnswer ? Math.round(1000 * row.match / (row.n - row.noAnswer)) / 10 : null;
  rows.push(row);
}

mkdirSync(join(ROOT, 'blind'), { recursive: true });
appendFileSync(join(ROOT, 'blind', 'history.jsonl'), rows.map(r => JSON.stringify(r) + '\n').join(''));
const total = rows.reduce((t, r) => ({ n: t.n + r.n - r.noAnswer, match: t.match + r.match }), { n: 0, match: 0 });
console.log(`## First contact: ${family} (seed ${seed}, commit ${commit.slice(0, 8)})\n`);
console.log('| model | queries | match | not match | Power BI rejects | no answer | rate |\n|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.model} | ${r.n} | ${r.match} | ${r.notMatch} | ${r.rejected} | ${r.noAnswer} | ${r.rate ?? '-'}% |`);
console.log(`\n**${total.match} of ${total.n} on first contact (${total.n ? (100 * total.match / total.n).toFixed(1) : '-'}%)**`);

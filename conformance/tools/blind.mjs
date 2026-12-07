// A blind round's score (blind.yml): dax-sql on random queries nobody has seen, held to Power BI's
// answers before anyone looks at them. The suite says dax-sql matches the queries it was fixed
// against; this says whether it matches the next ones. A first-contact rate far below the suite's
// is rules fitted to cases, not DAX's.
//   node conformance/tools/blind.mjs <family> <report.json> <answers.json> <seed> <commit> [<pinned-report.json> <scorer commit>]
// Appends one row a model to blind/history.jsonl, prints the table, and puts `expect: error` on
// each query Power BI rejects (the suite asks it of them; Power BI is asked them again after).
// A query Power BI rejects counts as a match when dax-sql rejects it too, as in the suite.
// With <pinned-report.json> <scorer commit>: the same answers held to Power BI's by the runner of the
// last round's commit (blind.yml), so a change to the scorer cannot raise the round it ships in.
// The row then has ratePinned beside rate, and the table says so when they differ. Each row also
// counts the round's functions (functions: name -> queries using it), so what a round asked shows.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, loadQueries, loadGoldens } from './suite.mjs';

const [family, reportFile, answersFile, seed, commit, pinnedFile, scorer] = process.argv.slice(2);
if (!commit) throw new Error('usage: node conformance/tools/blind.mjs <family> <report.json> <answers.json> <seed> <commit> [<pinned-report.json> <scorer commit>]');
const outcomes = file => new Map(JSON.parse(readFileSync(file, 'utf8')).queries.map(q => [q.id, q.outcome]));
const report = outcomes(reportFile);
// The pinned scorer's report: absent when it could not run (the row says ratePinned null).
const pinned = pinnedFile && existsSync(pinnedFile) ? outcomes(pinnedFile) : null;
const answers = JSON.parse(readFileSync(answersFile, 'utf8'));
const queries = loadQueries().filter(q => q.family === family);
if (!queries.length) throw new Error(`no queries in family ${family}`);

const date = new Date().toISOString().slice(0, 10);
const rows = [];
for (const model of [...new Set(queries.map(q => q.model))].sort()) {
  const goldens = loadGoldens(model, family);
  const row = { date, family, shape: queries.some(q => q.sql) ? 'report' : 'deep', seed: Number(seed), commit, model, n: 0, match: 0, notMatch: 0, rejected: 0, noAnswer: 0 };
  let matchPinned = 0;
  const functions = {};
  for (const q of queries.filter(x => x.model === model)) {
    const key = `${q.model}/${q.family}/${q.id}`, g = goldens[q.id];
    row.n++;
    for (const f of new Set([...q.dax.replace(/\/\/.*$/gm, '').matchAll(/\b([A-Z][A-Z0-9]*(?:\.[A-Z0-9]+)*)\s*\(/g)].map(m => m[1]))) functions[f] = (functions[f] ?? 0) + 1;
    if (!g || g.hash !== q.hash) { row.noAnswer++; continue; }
    if (g.error) {
      row.rejected++;
      if (answers[key]?.error) { row.match++; matchPinned++; } else row.notMatch++;
      const file = join(ROOT, 'queries', q.model, q.family, `${q.id}.${q.sql ? 'sql' : 'dax'}`);
      writeFileSync(file, `${q.sql ? '--' : '//'} expect: error\n${q.dax}`);
      continue;
    }
    if (report.get(key) === 'match') row.match++; else row.notMatch++;
    if (pinned?.get(key) === 'match') matchPinned++;
  }
  const rate = m => (row.n - row.noAnswer ? Math.round(1000 * m / (row.n - row.noAnswer)) / 10 : null);
  row.rate = rate(row.match);
  if (scorer) Object.assign(row, { scorer, ratePinned: pinned ? rate(matchPinned) : null });
  row.functions = Object.fromEntries(Object.entries(functions).sort(([a], [b]) => a.localeCompare(b)));
  rows.push(row);
}

mkdirSync(join(ROOT, 'blind'), { recursive: true });
appendFileSync(join(ROOT, 'blind', 'history.jsonl'), rows.map(r => JSON.stringify(r) + '\n').join(''));
const total = rows.reduce((t, r) => ({ n: t.n + r.n - r.noAnswer, match: t.match + r.match }), { n: 0, match: 0 });
console.log(`## First contact: ${family} (seed ${seed}, commit ${commit.slice(0, 8)})\n`);
console.log('| model | queries | match | not match | Power BI rejects | no answer | rate |\n|---|---|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.model} | ${r.n} | ${r.match} | ${r.notMatch} | ${r.rejected} | ${r.noAnswer} | ${r.rate ?? '-'}% |`);
if (scorer) {
  const off = rows.filter(r => r.ratePinned !== r.rate);
  console.log(off.length
    ? `\n**The last round's scorer (${scorer.slice(0, 8)}) says otherwise:** ${off.map(r => `${r.model} ${r.ratePinned == null ? 'did not run' : `${r.ratePinned}%`}`).join(', ')}`
    : `\nThe last round's scorer (${scorer.slice(0, 8)}) agrees on every model.`);
}
console.log(`\n**${total.match} of ${total.n} on first contact (${total.n ? (100 * total.match / total.n).toFixed(1) : '-'}%)**`);

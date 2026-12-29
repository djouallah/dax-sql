// Whether the engine gives the same answer on every run: two runs' answers (runner/run.mjs
// --answers) held to be the same, query by query. Stable (stable-answer.mjs) holds this commit's
// plain answers to those with the orphans known (facts true of the data change no answer) and to
// those with DuckDB free to give rows in any order where the SQL sets none (preserve_insertion_order
// off, DAXSQL_UNORDERED). Rows the same in order where the query orders them (an ORDER BY's ties
// are in the answer), as a multiset where it does not; every value the same (a text exactly, a
// number within 1e-9 of its size: a sum's last digits move with the order it adds in); an error in
// both or in neither. Power BI's answer is one: an engine whose answer moves matches it by chance,
// or misses it by chance; either is a bug.
//
//   node conformance/tools/determinism.mjs <answers a.json> <answers b.json>   (exit 1 when any differ)
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { sameRows } from './rows.mjs';
import { parseAnswer, stringifyAnswer } from './answers.mjs';

const tables = x => (x.error != null ? null : x.results ?? [x]);
// (The column names too: an answer renamed is another.)
export const same = (x, y) => {
  if ((x.error != null) !== (y.error != null)) return false;
  if (x.error != null) return true;
  const tx = tables(x), ty = tables(y);
  return tx.length === ty.length && tx.every((t, i) => JSON.stringify(t.columns) === JSON.stringify(ty[i].columns)
    && Array.isArray(t.rows) && Array.isArray(ty[i].rows) && sameRows(t.rows, ty[i].rows, x.ordered));
};
const show = x => (!x ? 'no answer' : x.error != null ? `error: ${String(x.error).slice(0, 200)}` : stringifyAnswer(tables(x).map(t => t.rows)).slice(0, 300));

// The queries whose answers differ: [{ id, a, b }] (a and b shown short).
export function differences(a, b) {
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  return { total: ids.length, differ: ids.filter(id => !a[id] || !b[id] || !same(a[id], b[id])).map(id => ({ id, a: show(a[id]), b: show(b[id]) })) };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [a, b] = process.argv.slice(2).map(f => parseAnswer(readFileSync(f, 'utf8')));
  const { total, differ } = differences(a, b);
  for (const d of differ) console.log(`DIFFERS ${d.id}\n    a: ${d.a}\n    b: ${d.b}`);
  console.log(`${total - differ.length} of ${total} the same, ${differ.length} differ`);
  process.exit(differ.length ? 1 : 0);
}

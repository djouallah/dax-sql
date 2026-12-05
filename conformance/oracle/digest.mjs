// Power BI's answers too large to keep (oracle/oracle.py --max-rows wrote them to files, one row of
// JSON a line), each made its count of rows and their hash (tools/rows.mjs digestKeys), what the
// runner holds an engine's answer to: { hash, columns, n, digest } in place of { hash, columns, spill }.
// The spill files are read line by line and deleted. A query Power BI timed out on is dropped.
//   node oracle/digest.mjs <golden dir> <queries.json>
import { createReadStream, readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { join } from 'node:path';
import { rowKey, digestKeys, ordered } from '../tools/rows.mjs';

const [dir, queriesFile] = process.argv.slice(2);
if (!dir || !queriesFile) throw new Error('usage: node oracle/digest.mjs <golden dir> <queries.json>');
const dax = new Map(JSON.parse(readFileSync(queriesFile, 'utf8')).queries.map(q => [`${q.model}/${q.family}/${q.id}`, q.dax]));

const digest = async (file, inOrder) => {
  const keys = [];
  for await (const line of createInterface({ input: createReadStream(file, 'utf8'), crlfDelay: Infinity })) if (line) keys.push(rowKey(JSON.parse(line)));
  rmSync(file);
  return { n: keys.length, digest: digestKeys(keys, inOrder) };
};

for (const model of readdirSync(dir, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name)) {
  for (const name of readdirSync(join(dir, model)).filter(f => f.endsWith('.json'))) {
    const path = join(dir, model, name), family = name.slice(0, -5);
    const goldens = JSON.parse(readFileSync(path, 'utf8'));
    let changed = false;
    for (const [id, g] of Object.entries(goldens)) {
      const inOrder = ordered(dax.get(`${model}/${family}/${id}`) ?? '');
      // A query Power BI does not answer in time (XMLA: 5 min) at the scale: dropped, not held.
      if (/timed out/.test(g.error ?? "")) { delete goldens[id]; console.log(`${model}/${family}/${id}: timed out, dropped`); changed = true; continue; }
      if (g.spill) {
        const { spill, ...rest } = g;
        goldens[id] = { ...rest, ...(await digest(spill, inOrder)) };
        console.log(`${model}/${family}/${id}: ${goldens[id].n} rows, kept as their hash`);
        changed = true;
      }
      for (const [i, r] of (g.results ?? []).entries()) if (r.spill) {
        const { spill, ...rest } = r;
        g.results[i] = { ...rest, ...(await digest(spill, inOrder)) };
        changed = true;
      }
    }
    if (changed) writeFileSync(path, JSON.stringify(goldens, null, 1) + '\n');
  }
}

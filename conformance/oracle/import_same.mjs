// The Import goldens as they are kept (golden-import/): where Power BI answers an Import model as it
// answers the Direct Lake one, { hash, same: true } in place of the answer, so that the folder shows
// what differs. After oracle.py --golden=golden-import; suite.mjs loadImportGoldens reads them back.
//   node conformance/oracle/import_same.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { IMPORT_GOLDENS, ROOT } from '../tools/suite.mjs';
import { parseAnswer, stringifyAnswer } from '../tools/answers.mjs';

let same = 0, other = 0;
const read = f => (existsSync(f) ? parseAnswer(readFileSync(f, 'utf8')) : {});
for (const model of readdirSync(IMPORT_GOLDENS)) for (const file of readdirSync(join(IMPORT_GOLDENS, model))) {
  const path = join(IMPORT_GOLDENS, model, file), goldens = read(path), lake = read(join(ROOT, 'golden', model, file));
  // (An error is the same as an error: its text names the storage mode, and is not compared.)
  const alike = (a, b) => b && a.hash === b.hash && (a.error ? !!b.error : !b.error && stringifyAnswer([a.columns, a.rows, a.results]) === stringifyAnswer([b.columns, b.rows, b.results]));
  const lines = Object.entries(goldens).map(([id, g]) => {
    const is = g.same || alike(g, lake[id]);
    if (is) same++; else other++;
    return ` ${JSON.stringify(id)}: ${stringifyAnswer(is ? { hash: g.hash, same: true } : g)}`;
  });
  writeFileSync(path, `{\n${lines.join(',\n')}\n}\n`);
}
console.log(`Import: ${same} answers are Direct Lake's, ${other} are not`);

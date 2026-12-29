// The Import goldens as they are kept (golden-import/): where Power BI answers an Import model as it
// answers the Direct Lake one (as the suite compares answers: rows.mjs), { hash, same: true } in place of the answer, so that the folder shows
// what differs. After oracle.py --golden=golden-import; suite.mjs loadImportGoldens reads them back.
//   node conformance/oracle/import_same.mjs
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { IMPORT_GOLDENS, ROOT, loadQueries } from '../tools/suite.mjs';
import { ordered } from '../tools/rows.mjs';
import { same as alike } from '../tools/determinism.mjs';
import { parseAnswer, stringifyAnswer } from '../tools/answers.mjs';

const inOrder = new Map(loadQueries({ probes: true }).map(q => [`${q.model}/${q.family}/${q.id}`, ordered(q.dax)]));
let same = 0, other = 0;
const read = f => (existsSync(f) ? parseAnswer(readFileSync(f, 'utf8')) : {});
for (const model of readdirSync(IMPORT_GOLDENS)) for (const file of readdirSync(join(IMPORT_GOLDENS, model))) {
  const path = join(IMPORT_GOLDENS, model, file), goldens = read(path), lake = read(join(ROOT, 'golden', model, file));
  const lines = Object.entries(goldens).map(([id, g]) => {
    const l = lake[id], by = { ordered: inOrder.get(`${model}/${file.slice(0, -5)}/${id}`) ?? true };
    const is = g.same || (l?.hash === g.hash && alike({ ...g, ...by }, { ...l, ...by }));
    if (is) same++; else other++;
    return ` ${JSON.stringify(id)}: ${stringifyAnswer(is ? { hash: g.hash, same: true, ...(g.pr && { pr: g.pr }) } : g)}`;
  });
  writeFileSync(path, `{\n${lines.join(',\n')}\n}\n`);
}
console.log(`Import: ${same} answers are Direct Lake's, ${other} are not`);

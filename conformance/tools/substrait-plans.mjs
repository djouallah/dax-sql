// Every suite query's query plan as Substrait (substrait.js), the plans every dialect's SQL is
// written from (correlated: DuckDB's; unnested: the other engines'; optimized: planSql's), one
// JSON file each, for substrait_check.py to read against the Substrait specification. Each is
// also read back and written again, and must come back the same (substrait-roundtrip.mjs): a
// plan that does not fails the run.
//
//   node conformance/tools/substrait-plans.mjs <out dir>
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { createCompiler } from '../../src/index.js';
import { tmslToModel } from '../../formats/tmsl.js';
import { ossieToTmsl } from '../../formats/ossie.js';
import { loadQueries, modelDir } from './suite.mjs';
import { roundTrip, MODES } from './substrait-roundtrip.mjs';
import { MODEL_PATH as OSSIE_MODEL, CASES as OSSIE_CASES } from '../ossie/cases.mjs';
// The caller, as the Oracle's app is to Power BI: a name, which no row of the suite's data holds.
const ORACLE_USER = 'oracle@dax-sql.invalid';

const out = process.argv[2];
mkdirSync(out, { recursive: true });
const compilers = new Map();
let n = 0, refused = 0;
const lost = [];
// The queries come a model at a time: a model's compilers (each with its cache of compiled
// queries) are let go once the next model starts, or 7,000 queries outgrow the heap.
let model;
for (const q of loadQueries()) {
  if (q.model !== model) { compilers.clear(); model = q.model; }
  const k = `${q.model}|${JSON.stringify(q.roles ?? null)}`;
  if (!compilers.has(k)) compilers.set(k, createCompiler(tmslToModel(JSON.parse(readFileSync(join(modelDir(q.model), 'model.bim'), 'utf8'))), { columnNames: 'dax', user: ORACLE_USER, ...(q.roles ? { roles: q.roles } : {}) }));
  for (const mode of Object.keys(MODES)) {
    let plan;
    try { ({ plan } = compilers.get(k).substrait(q.dax, MODES[mode])); } catch { refused++; continue; }
    writeFileSync(join(out, `${q.model}__${q.family}__${q.id}__${mode}.json`), JSON.stringify(plan));
    n++;
    // A round trip that throws is one that does not come back the same, named.
    let diff;
    try { diff = roundTrip(compilers.get(k), q.dax, mode); } catch (e) { diff = `the round trip throws: ${e.message}`; }
    if (diff) lost.push(`${q.model}/${q.family}/${q.id} (${mode}): ${diff}`);
  }
}
// OSSIE_SQL_2026 conformance suite (conformance/ossie/): standard Substrait plans + round trip.
const ossieCompiler = createCompiler(tmslToModel(ossieToTmsl(parse(readFileSync(OSSIE_MODEL, 'utf8')))), { columnNames: 'dax' });
for (const c of OSSIE_CASES) {
  const dax = c.dax ?? ossieCompiler.sqlToDax(c.sql).dax;
  for (const mode of Object.keys(MODES)) {
    let diff;
    try { diff = roundTrip(ossieCompiler, dax, mode); } catch (e) { diff = `the round trip throws: ${e.message}`; }
    if (diff) lost.push(`ossie/${c.id} (${mode}): ${diff}`);
    let plan;
    try { ({ plan } = ossieCompiler.substrait(dax, MODES[mode])); } catch { refused++; continue; }
    writeFileSync(join(out, `ossie__expr__${c.id.replaceAll('/', '__')}__${mode}.json`), JSON.stringify(plan));
    n++;
  }
}
console.log(`${n} plans written (${refused} queries the plan refuses); ${n - lost.length} of ${n} come back the same from Substrait`);
for (const l of lost) console.log(`::error::the Substrait round trip changes ${l}`);
if (lost.length) process.exit(1);

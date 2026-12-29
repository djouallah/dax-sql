// What the oracle (oracle/oracle.py) needs, in a folder:
//   <out>/<name>.SemanticModel/  each model as a Fabric item (.platform, definition.pbism,
//                                model.bim): a Direct Lake model, each table a Direct Lake
//                                partition over its Delta table in the lakehouse
//                                (oracle/lakehouse_env.py wrote them; DIRECTLAKE_HOST and
//                                DIRECTLAKE_ENDPOINT its SQL endpoint), with no fallback to
//                                DirectQuery. Direct Lake is what dax-sql answers for: what it
//                                loads (a text cut to 32,764 characters) is what Power BI reads.
//                                With --import (or without DIRECTLAKE_HOST), an Import model whose
//                                tables are M #table literals (no data source, no credentials)
//   <out>/queries.json           the deployed name of each model, and every query:
//                                { model, family, id, dax, roles, hash }; a SELECT's dax is the
//                                DAX query it stands for (the compiler's sqlToDax)
//
//   node oracle/export.mjs <out> [--model <model> --as <name>] [--import] [--questions <file>]
//
// --import: every model as an Import one, dax-conformance-import-<model> (golden-import/).
// --questions: a pull request's questions (tools/pr/verdict.mjs questions(): { key, model, semantics,
// dax, roles }) in place of the suite's, on models of their own (dax-conformance-pr-<model>), so
// that a pull request and the Oracle never publish over each other. For oracle.py --answers.
//
// --model/--as: that model only, its tables the lakehouse's <name>_<table> (lakehouse.py
// name=dir) and the item dax-conformance-<name>: the tpcds model over TPC-DS at a scale factor
// (oracle-scale.yml).
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { loadQueries, readBim, modelDir } from '../tools/suite.mjs';
import { parseCsv } from '../tools/csv.mjs';
import { createCompiler } from '../../src/index.js';
import { tmslToModel } from '../../formats/tmsl.js';

const argv = process.argv.slice(2);
const opt = name => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : undefined; };
const out = argv[0];
if (!out) throw new Error('usage: node oracle/export.mjs <out> [--model <model> --as <name>]');
const only = opt('model'), as = opt('as') ?? only, asked = opt('questions') && JSON.parse(readFileSync(opt('questions'), 'utf8'));

const M_TYPE = { int64: 'Int64.Type', double: 'number', decimal: 'Currency.Type', string: 'text', dateTime: 'datetime', boolean: 'logical' };
const mValue = (v, type) => {
  if (v == null) return 'null';
  if (type === 'string') return `"${String(v).replace(/"/g, '""')}"`;
  if (type === 'dateTime') {
    const [, y, mo, d, h = 0, mi = 0, s = 0] = /^(\d+)-(\d+)-(\d+)(?:[ T](\d+):(\d+):(\d+))?/.exec(v).map(x => Number(x ?? 0));
    return `#datetime(${y},${mo},${d},${h},${mi},${s})`;
  }
  if (type === 'boolean') return v ? 'true' : 'false';
  // (An M number is a double: a whole number past 2^53 keeps its digits as a decimal alone.)
  return typeof v === 'bigint' ? `Decimal.From("${v}")` : String(v);
};

// A column's name in its Delta table, as engines/dax-sql-tsql/lakehouse.py writes it (safe()).
// (The model's own: lakehouse.py maps each column's logical name onto its files' physical one.)
const safe = (i, name) => name;
const { DIRECTLAKE_HOST: dlHost, DIRECTLAKE_ENDPOINT: dlEndpoint } = process.env;

function powerbiBim(model, lake) {
  const bim = readBim(model);
  // Power BI applies roles over XMLA only to a member of them: the oracle's app is one of each.
  const { AZURE_CLIENT_ID: app, AZURE_TENANT_ID: tenant } = process.env;
  const member = { memberName: `app:${app}@${tenant}`, identityProvider: 'AzureAD' };
  if (app && tenant) for (const r of bim.model.roles ?? []) r.members = [member];
  for (const t of bim.model.tables) {
    const p = t.partitions?.[0];
    if (p?.source?.type !== 'entity') continue;
    if (lake) {
      // Direct Lake over daxconf.<model>_<entity>: each data column read from its safe name.
      t.columns.filter(c => !c.type || c.type === 'data').forEach((c, i) => { c.sourceColumn = safe(i, c.sourceColumn ?? c.name); });
      t.partitions = [{ name: p.name, mode: 'directLake',
        source: { type: 'entity', entityName: `${as ?? model}_${p.source.entityName.toLowerCase()}`, schemaName: 'daxconf', expressionSource: 'DatabaseQuery' } }];
      continue;
    }
    const types = new Map(t.columns.filter(c => !c.type || c.type === 'data').map(c => [c.sourceColumn ?? c.name, c.dataType]));
    const file = join(modelDir(model), 'data', `${p.source.entityName}.csv`);
    const { columns, rows } = parseCsv(readFileSync(file, 'utf8'), c => types.get(c));
    const ty = columns.map(c => types.get(c));
    t.partitions = [{
      name: p.name,
      mode: 'import',
      source: {
        type: 'm',
        expression: [
          'let',
          `  Source = #table(type table [${columns.map((c, i) => `#"${c.replace(/"/g, '""')}" = ${M_TYPE[ty[i]]}`).join(', ')}], {`,
          ...rows.map((r, i) => `    {${r.map((v, j) => mValue(v, ty[j])).join(',')}}${i < rows.length - 1 ? ',' : ''}`),
          '  })',
          'in',
          '  Source',
        ],
      },
    }];
  }
  if (lake) {
    bim.model.expressions = [...(bim.model.expressions ?? []).filter(e => e.name !== 'DatabaseQuery'), { name: 'DatabaseQuery', kind: 'm',
      expression: ['let', `    database = Sql.Database("${dlHost}", "${dlEndpoint}")`, 'in', '    database'] }];
    // An answer Direct Lake cannot give is an error, not DirectQuery's answer.
    bim.model.directLakeBehavior = 'directLakeOnly';
  }
  return bim;
}

// The suite's queries, and the probes (suite.mjs): Power BI answers both.
const LAKE = !!dlHost && !argv.includes('--import');
const queries = asked ? asked.map(({ key, model, semantics, dax, roles }) => ({ key, dax, roles, model: semantics === 'import' ? `import-${model}` : model }))
  : loadQueries({ model: only, probes: true });
if (asked && !dlHost && asked.some(q => q.semantics !== 'import')) throw new Error('--questions: a Direct Lake question needs DIRECTLAKE_HOST');
// A SELECT's DAX query, which Power BI answers. A LIMIT or OFFSET is not DAX: no suite SELECT has one.
const compilers = new Map();
function daxOf(model, text) {
  if (!compilers.has(model)) compilers.set(model, createCompiler(tmslToModel(readBim(model))));
  const { dax, limit, offset } = compilers.get(model).sqlToDax(text);
  if (limit != null || offset != null) throw new Error(`${model}: a suite SELECT has no LIMIT or OFFSET: ${text}`);
  return dax;
}
const models = [...new Set(queries.map(q => q.model))];
const names = Object.fromEntries(models.map(m => [m, `dax-conformance-${asked ? 'pr-' : argv.includes('--import') ? 'import-' : ''}${as ?? m}`]));
for (const model of models) {
  const importOf = asked && /^import-(.*)$/.exec(model)?.[1];
  const bim = powerbiBim(importOf || model, LAKE && !importOf);
  const name = names[model];
  bim.name = name;
  const item = join(out, `${name}.SemanticModel`);
  mkdirSync(item, { recursive: true });
  writeFileSync(join(item, 'model.bim'), JSON.stringify(bim, null, 1));
  writeFileSync(join(item, 'definition.pbism'), JSON.stringify({ version: '1.0' }));
  // A logical id fixed by the name, so that a run updates the item an earlier one made.
  const h = createHash('sha1').update(name).digest('hex');
  writeFileSync(join(item, '.platform'), JSON.stringify({
    $schema: 'https://developer.microsoft.com/json-schemas/fabric/gitIntegration/platformProperties/2.0.0/schema.json',
    metadata: { type: 'SemanticModel', displayName: name },
    config: { version: '2.0', logicalId: `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}` },
  }, null, 2));
  console.log(`${item}: ${bim.model.tables.length} tables`);
}
writeFileSync(join(out, 'queries.json'), JSON.stringify({
  models: names,
  queries: queries.map(({ key, model, family, id, dax, roles, hash, sql }) => ({ ...(key && { key }), model, family, id, dax: sql ? daxOf(model, dax) : dax, roles, hash })),
}, null, 1));
console.log(`${queries.length} queries`);

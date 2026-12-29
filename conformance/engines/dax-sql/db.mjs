// A dax-sql checkout, and the suite's models on DuckDB, for the adapter (adapter.mjs) and the
// check that runs every query by two checkouts (bench.mjs).
//   const e = await engine('<dax-sql checkout>');
//   const db = await e.database(modelPath, dataDir);   // { bim, model, con }
//   const { sql, columns } = e.createCompiler(db.model, options).compile(dax);
//   const options = await e.hostOptions(db);          // what a host passes: facts of the data
//   const answer = await answerOf(compiler, dax, run); // { columns, rows }, { results } or { error }
// The compiler and DuckDB both come from the checkout (its src/ and its node_modules), so a
// check tests whichever commit is there. The model is read from the TMSL with the checkout's
// formats/tmsl.js (a checkout from before formats/ took the TMSL itself); one given as an
// Apache Ossie YAML file is read as the TMSL it stands for (formats/ossie.js; `yaml` from the
// checkout).
import { readFileSync, existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const DUCK_TYPE = { int64: 'BIGINT', double: 'DOUBLE', decimal: 'DECIMAL(18,4)', string: 'VARCHAR', boolean: 'BOOLEAN', dateTime: 'TIMESTAMP' };
const sqlString = s => `'${String(s).replace(/'/g, "''")}'`;
const ident = s => `"${String(s).replace(/"/g, '""')}"`;

export async function engine(dir, { DuckDBInstance: duck } = {}) {
  const root = resolve(dir);
  const { createCompiler } = await import(pathToFileURL(join(root, 'src', 'index.js')));
  const require = createRequire(join(root, 'package.json'));
  const DuckDBInstance = duck ?? require('@duckdb/node-api').DuckDBInstance;
  const formats = existsSync(join(root, 'formats', 'tmsl.js'));
  const { tmslToModel } = formats ? await import(pathToFileURL(join(root, 'formats', 'tmsl.js'))) : { tmslToModel: bim => bim };
  async function readModel(path) {
    const text = readFileSync(path, 'utf8');
    if (!/\.ya?ml$/i.test(path)) return JSON.parse(text);
    const { ossieToTmsl } = await import(pathToFileURL(join(root, 'formats', 'ossie.js')));
    return ossieToTmsl(require('yaml').parse(text));
  }
  // The model and a DuckDB holding its data (one CSV per table); `con` to share one between
  // two checkouts.
  async function database(modelPath, dataDir, con = null) {
    const bim = await readModel(modelPath);
    if (!con) {
      // DAXSQL_THREADS: DuckDB's threads; DAXSQL_UNORDERED=1: rows in any order where the SQL
      // sets none (preserve_insertion_order off). tools/determinism.mjs holds the answers the same.
      const config = { ...(process.env.DAXSQL_THREADS ? { threads: process.env.DAXSQL_THREADS } : {}),
        ...(process.env.DAXSQL_UNORDERED ? { preserve_insertion_order: 'false' } : {}) };
      con = await (await DuckDBInstance.create(':memory:', config)).connect();
      for (const t of bim.model.tables) {
        const s = t.partitions?.[0]?.source;
        if (s?.type !== 'entity') continue;
        const file = join(dataDir, `${s.entityName}.csv`);
        if (!existsSync(file)) throw new Error(`no data for ${t.name}: ${file}`);
        const cols = t.columns.filter(c => !c.type || c.type === 'data');
        const columns = `{${cols.map(c => `${sqlString(c.sourceColumn ?? c.name)}: ${sqlString(DUCK_TYPE[c.dataType] ?? 'VARCHAR')}`).join(', ')}}`;
        const table = ident(s.entityName);
        await con.run(`CREATE TABLE ${table} AS SELECT * FROM read_csv(${sqlString(file)}, header = true, columns = ${columns}, nullstr = '', allow_quoted_nulls = false, quote = '"', escape = '"')`);
        // The hand-written SQL uses DATE arithmetic. Narrow only after checking every timestamp.
        const dates = cols.filter(c => c.dataType === 'dateTime').map(c => ident(c.sourceColumn ?? c.name));
        if (dates.length) {
          const checks = dates.map(c => `bool_or(${c} <> ${c}::DATE)`);
          const [hasTime] = (await con.runAndReadAll(`SELECT ${checks.join(', ')} FROM ${table}`)).getRowsJS();
          for (const [i, col] of dates.entries()) {
            if (!hasTime[i]) await con.run(`ALTER TABLE ${table} ALTER COLUMN ${col} TYPE DATE`);
          }
        }
      }
    }
    return { bim, model: tmslToModel(bim), con };
  }
  // The options a host passes, read from the data with the compiler's own statements. The text
  // columns to read cut (trailingSpacesCheck), as Power BI loads them; with `orphans`, whether each
  // relationship's many side holds a key its one side lacks, and whether its text keys meet by
  // ignoring case alone (factsCheck): facts true of the data, which change no answer.
  async function hostOptions(db, { orphans = false, trim = true, semantics = null } = {}) {
    const mode = semantics ? { semantics } : {}, c = createCompiler(db.model, mode), options = { ...mode };
    const row = async sql => (await db.con.runAndReadAll(sql)).getRowsJS()[0];
    if (orphans) {
      const { sql, read } = c.factsCheck({ only: c.orphanCheck().rels.map(r => r.key) });
      const known = sql ? read(await row(sql)) : { orphans: {} };
      options.orphans = rel => known.orphans[rel.key];
      if (known.mixedCase) options.mixedCase = rel => known.mixedCase[rel.key];
    }
    if (trim) {
      const { sql, columns } = c.trailingSpacesCheck();
      const cut = columns.length ? await row(sql) : [];
      const padded = new Set(columns.filter((_, i) => cut[i] === true).map(x => x.key));
      if (padded.size) options.trailingSpaces = x => padded.has(x.key);
    }
    return options;
  }
  return { root, createCompiler, DuckDBInstance, database, hostOptions };
}

// The model under the name the Oracle deploys it by (INFO.CATALOGS says it): as the suite names it, or
// as an Import one (oracle/export.mjs --import).
export const deployed = (model, semantics) => (semantics === 'import' && model.name ? { ...model, name: model.name.replace(/^dax-conformance-/, '$&import-') } : model);

// The caller, as the Oracle's app is to Power BI: a name, which no row of the suite's data holds.
export const ORACLE_USER = 'oracle@dax-sql.invalid';
export const CALLER = { columnNames: 'dax', user: ORACLE_USER, userObjectId: '00000000-0000-0000-0000-000000000000' };

// A query's answer as the suite holds it, its SQL run by `run(sql)` (rows of DuckDB's values).
// Each EVALUATE of the query, in order (compileAll); one is the answer itself, several its
// results. A SELECT (the SQL front end) is one. optimize: the plan the optimizer's own passes
// make, not compile()'s.
export async function answerOf(c, dax, run, { optimize = false } = {}) {
  try {
    const all = optimize ? c.planSqlAll(dax, { optimize: true }) : c.isSql(dax) ? [c.compile(dax)] : c.compileAll(dax);
    const results = [];
    for (const { sql, columns } of all) results.push({ columns: columns.map(x => x.name), rows: (await run(sql)).map(r => r.map(answerValue)) });
    return results.length === 1 ? results[0] : { results };
  } catch (err) {
    return { error: `${err.code ? `${err.code}: ` : ''}${err.message.split('\n')[0]}` };
  }
}

// The adapters write large integers directly, before the in-memory Number conversion.
export const answerValue = v => typeof v === 'bigint' && !Number.isSafeInteger(Number(v)) ? v : value(v);

// A DuckDB value for tools comparing JS numbers in memory.
export function value(v) {
  if (typeof v === 'bigint') return Number(v);
  if (v instanceof Date) {
    const iso = v.toISOString();
    return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, 19).replace('T', ' ');
  }
  if (v && typeof v === 'object' && 'toDouble' in v) v = v.toDouble();
  // NaN and an infinity, which JSON has no number for, as their names (as the goldens have them).
  if (typeof v === 'number' && !Number.isFinite(v)) return Number.isNaN(v) ? 'NaN' : v > 0 ? 'Infinity' : '-Infinity';
  return v;
}

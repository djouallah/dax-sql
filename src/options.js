// The public API's options, checked (DESIGN.md, Contract): a key the call does not take, or a
// value of the wrong kind, is an INPUT error naming it and what is taken. An option undefined or
// null is not checked: the call reads it as before (null, a view's tablesFrom: none).
import { DaxError } from './errors.js';

const fn = v => typeof v === 'function';
const bool = v => typeof v === 'boolean';
const str = v => typeof v === 'string';
const object = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const oneOf = (...xs) => Object.assign(v => xs.includes(v), { says: xs.map(x => JSON.stringify(x)).join(' or ') });

// Each option: its test, and what it says a value must be.
const KIND = new Map([[fn, 'a function'], [bool, 'true or false'], [str, 'a text'], [object, 'an object']]);
const says = test => test.says ?? KIND.get(test) ?? 'a valid value';

export const input = msg => new DaxError(msg, { code: 'INPUT' });

// `what` names the call (createCompiler, define…); `spec` maps each key it takes to its test.
export function checkOptions(what, options, spec) {
  if (options == null) return {};
  if (!object(options)) throw input(`${what}: the options are an object, not ${Array.isArray(options) ? 'an array' : typeof options}`);
  for (const [k, v] of Object.entries(options)) {
    if (v == null) continue;
    const test = spec[k];
    if (!test) throw input(`${what}: no option ${k} (it takes ${Object.keys(spec).join(', ')})`);
    if (!test(v)) throw input(`${what}: ${k} is ${says(test)}`);
  }
  return options;
}

export const FACTS = ['orphans', 'trailingSpaces', 'mixedCase'];
export const COMPILER = {
  tableSource: fn,
  tableRows: fn,
  dialect: Object.assign(v => str(v) || (object(v) && typeof v.name === 'string'), { says: '"duckdb", "tsql", "polars", "sparksql" or a Dialect' }),
  columnNames: oneOf('short', 'dax'),
  castOutput: Object.assign(v => bool(v) || (object(v) && Object.values(v).every(fn)), { says: 'true, false or an object of functions by type' }),
  assumeIntegrity: bool,
  semantics: oneOf('directlake', 'import'),
  trailingSpaces: fn,
  orphans: fn,
  mixedCase: fn,
  user: str,
  userObjectId: str,
  roles: Object.assign(v => str(v) || (Array.isArray(v) && v.every(str)), { says: 'a role name or a list of them' }),
  params: object,
  // factsCheck().read's: { orphans: { [rel.key]: bool }, trailingSpaces: { [column.key]: bool },
  // mixedCase: { [rel.key]: bool } }.
  // (Its orphanSample, the missing keys it found, is the host's: taken and left unread here.)
  facts: Object.assign(v => object(v) && Object.keys(v).every(k => FACTS.includes(k) || k === 'orphanSample')
    && FACTS.every(k => v[k] == null || (object(v[k]) && Object.values(v[k]).every(bool))),
  { says: '{ orphans: { key: true or false }, trailingSpaces: { key: true or false }, mixedCase: { key: true or false } }, as factsCheck().read gives it' }),
};

// (unnest and correlated name the plan there is with no option, from when each was one of its own.)
export const PLAN = { optimize: bool, correlated: bool, unnest: bool };
export const ORPHAN_CHECK = {
  only: Object.assign(v => Array.isArray(v) && v.every(str), { says: "a list of relationship keys (orphanCheck().rels' keys)" }),
};
export const FACTS_CHECK = {
  tables: Object.assign(v => Array.isArray(v) && v.every(str), { says: 'a list of the model\'s table names' }),
  only: Object.assign(v => Array.isArray(v) && v.every(str), { says: 'a list of fact keys (factsCheck().tables\' keys)' }),
  // The incremental check (#40): the last answers, what happened to each table since, and its added rows.
  previous: Object.assign(v => object(v) && FACTS.every(k => v[k] == null || (object(v[k]) && Object.values(v[k]).every(bool))),
    { says: '{ orphans: { key: bool }, trailingSpaces: { key: bool } }, the last answers (orphanSample taken and ignored)' }),
  changes: Object.assign(v => object(v) && Object.values(v).every(c => ['same', 'appended', 'kept', 'other'].includes(c)),
    { says: "{ table: 'same' | 'appended' | 'kept' | 'other' }" }),
  rowsAdded: fn,
};
export const SUBSTRAIT = { ...PLAN, inline: bool, tableName: fn, tableSchema: fn, duckdbExtensions: bool };
export const VIEWS = {
  fullNames: bool,
  db: str,
  dialect: COMPILER.dialect,
  viewColumns: Object.assign(v => Array.isArray(v) && v.every(c => Array.isArray(c) && c.length === 2 && str(c[0]) && str(c[1])),
    { says: 'a list of [name, SQL type]' }),
};
export const DEFINE = {
  path: str, db: str, schema: str, mode: oneOf('create', 'replace', 'if_not_exists', 'restore'), tablesFrom: str,
  columns: object, error: str, ...COMPILER,
};
export const UPDATE = {
  tableSource: fn, tablesFrom: str, columns: object,
};
export const DROP = { ifExists: bool };
export const NAMES = { match: fn };
const probeMap = Object.assign(v => v instanceof Map || object(v), { says: 'a Map or object of probe results' });
const posInt = Object.assign(v => Number.isInteger(v) && v >= 1, { says: 'a positive integer' });
export const COMPILE = { probes: probeMap, maxKeys: posInt };
export const REWRITE = { probes: probeMap, maxKeys: posInt };

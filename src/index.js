// dax-sql: DAX queries, or SQL SELECTs, over a semantic model -> one SQL SELECT.
//
//   import { createCompiler } from 'dax-sql';
//   const dax = createCompiler(model, { tableSource: t => `v_${t.name}` });
//   const { sql, columns } = dax.compile('EVALUATE SUMMARIZECOLUMNS(...)');
//
// `model` is dax-sql's model object (model.js says its shape), which no file is: the readers
// in formats/ (dax-sql/formats/tmsl.js, dax-sql/formats/ossie.js) make one from a TMSL
// model.bim or an Apache Ossie model.
// Options:
//   dialect        'duckdb' (the default), 'tsql' (the Fabric SQL endpoint and Warehouse),
//                  'polars' (Polars SQL), 'sparksql' (Spark SQL / LakeSail Sail), or a Dialect
//                  instance (see dialects/base.js)
//   tableSource    (table) => SQL that names a model table's rows; by default its source's
//                  entity ("schema"."entity"), else its name
//   columnNames    'short' (the default: the column or the expression's name) or 'dax'
//                  ('Table'[Column], [Measure]) for the result's columns
//   castOutput     true (the default): whole numbers as BIGINT, numbers as DOUBLE; or, by
//                  the column's type, a function of its SQL ({ int: s => `CAST(${s} AS INTEGER)` })
//   semantics      'directlake' (default) or 'import'. Import checks missing keys
//                  before adding a blank row, trims trailing spaces and keeps up to
//                  32,766 characters of stored text, ignoring trailingSpaces.
//   assumeIntegrity  true: every relationship relies on referential integrity, so a
//                  dimension's key is read off the fact's foreign key with no join, and no
//                  table has DAX's blank row (no check of the facts for keys a dimension lacks):
//                  a departure from DAX where some key has no row. A relationship's own flag
//                  (TMSL's relyOnReferentialIntegrity) decides the blank row as Direct Lake
//                  does: a table has it unless every relationship it is the one side of relies
//   orphans        ({ key, name, many: { table, column }, one: { table, column } }) => true | false |
//                  undefined: what the caller knows of a relationship's keys (read from its many
//                  side to its one side), as the data holds them now. false: the many side holds
//                  no key the one side lacks, a NULL or empty one included (checked by the
//                  caller), so its foreign key stands for the dimension's key and none of its
//                  rows is a member the dimension lacks. In Import, true says a missing key
//                  exists; undefined leaves the check to the SQL. In Direct Lake this option
//                  does not decide the blank row. Not a departure from DAX when it says what
//                  the data holds. orphanCheck() writes the statement that answers it for every
//                  relationship
//   mixedCase      (as orphans) => true | false | undefined: false: no key on one side of that
//                  relationship is a key on the other only by ignoring the case of its letters
//                  ("abc" and "ABC"), so its text keys are joined as they are stored, which an
//                  engine does faster; true or undefined: joined whatever their case, as Power BI
//                  does. factsCheck() answers it. Not read on T-SQL, whose = is its collation's
//   trailingSpaces ({ key, table, column }) => true: the text column holds a value past 32,764
//                  characters, so it is read cut there, as Direct Lake reads it (its trailing
//                  spaces kept, as Direct Lake keeps them): its value, length, filters and
//                  relationships; a query's ORDER BY that sorts such a value raises Power BI's
//                  page-size error. Others are read as stored. A date column: it holds a date
//                  before 1899-12-30, which Direct Lake does not load, so a statement that reads
//                  the column raises Power BI's error. trailingSpacesCheck() writes the statement
//                  that answers it for every text and date column
//   user           the value of USERNAME() and USERPRINCIPALNAME()
//   userObjectId   the value of USEROBJECTID() (the caller's Entra ID object id)
//   roles          the names of the model's roles to query as: every table's rows are those
//                  some role keeps (row-level security), and what every role hides is no name
//                  (object-level security)
//   params         the values of query parameters (@name), by name
import { Model } from './model.js';
import { compilerState } from './compiler-state.js';
import { parseExpression } from './parser.js';
import { DuckDBDialect } from './dialects/duckdb.js';
import { TSqlDialect } from './dialects/tsql.js';
import { PolarsDialect } from './dialects/polars.js';
import { SparkSqlDialect } from './dialects/sparksql.js';
import { Dialect } from './dialects/base.js';
import { DaxError, semantic } from './errors.js';
import { SqlTranslator, isSql, isSqlQuery, printDaxQuery, modelRelations, spliceStatement, numberMarkers } from './sql.js';
import { Lowerer } from './lower.js';
import { PlanSql } from './plan-sql.js';
import { toSubstrait } from './substrait.js';
import { readSubstrait } from './substrait-read.js';
import { standard } from './passes/standard.js';
import { fuseApplies } from './passes/fuse-applies.js';
import { share } from './passes/share.js';
import { inline } from './passes/inline.js';
import { prune } from './passes/prune.js';
import { renames } from './passes/renames.js';
import { exact } from './passes/exact.js';
import { unnest } from './passes/unnest.js';
import { fuse } from './passes/fuse.js';
import { joins } from './passes/joins.js';
import { outer } from './passes/outer.js';
import { trimScans } from './passes/trim.js';
import { ownRows } from './passes/own-rows.js';
import { rollupSteps } from './passes/rollup.js';
import { applyProbes } from './passes/probes.js';
import { factChecks } from './facts.js';
import { kids, scalarsOf } from './passes/decorrelate.js';
import { pipe, checked } from './check.js';
// A plan's size: its operators and its scalars' nodes, its definitions' once each.
function planSize(root) {
  let n = 0;
  const S = x => {
    if (!x || typeof x !== 'object') return;
    n++;
    if (x.k === 'exists') R(x.rel);
    for (const y of [...(x.a ?? []), ...(x.w ?? []).flat(), x.e]) S(y);
  };
  const R = r => { n++; kids(r).forEach(R); scalarsOf(r).forEach(S); };
  R(root.src);
  for (const d of root.defs ?? []) R(d.rel);
  return n;
}
// The passes of the plan every engine is given: its measures fused, its scalars standard, then
// unnested (passes/unnest.js): no apply, no correlated EXISTS; the σ over × it leaves joins, the
// measures over the same rows one grouping, a subtree held more than once one definition.
const makeUnnested = (sharePass, rollups, standardPass = standard) => pipe([
  ['ownRows', ownRows], ['fuseApplies', fuseApplies], ['standard', standardPass], ['unnest', unnest],
  ['joins', joins], ['fuse', fuse], ['outer', outer], ['prune', prune], ['joins', joins],
  ...rollups,
  ['outer', r => outer(r, true)], ['share', sharePass], ['inline', inline], ['renames', renames],
  ['share', sharePass], ['inline', inline], ['renames', renames], ['prune', prune], ['exact', exact],
]);
// The plan read back from Substrait, checked as any pass's (DAXSQL_CHECK).
const readBack = checked('the Substrait read back', x => x, { final: true });
import { explain as drawPlan } from './explain.js';
import { optimize, PASSES } from './passes/index.js';
import { checkOptions, input as inputError, COMPILER, PLAN, SUBSTRAIT, COMPILE } from './options.js';

export { DaxError } from './errors.js';
export { Dialect } from './dialects/base.js';
export { DuckDBDialect } from './dialects/duckdb.js';
export { TSqlDialect } from './dialects/tsql.js';
export { PolarsDialect } from './dialects/polars.js';
export { SparkSqlDialect } from './dialects/sparksql.js';
export { parseQuery, parseExpression } from './parser.js';
export { parseSql, modelRelations, nameParts } from './sql.js';

// Semantic views (views.js): models named in SQL, and CREATE / DROP / SHOW SEMANTIC VIEW.
import { makeViews } from './views.js';
export const createViews = options => makeViews(createCompiler, options);
export { Model } from './model.js';

const DIALECTS = { duckdb: () => new DuckDBDialect(), tsql: () => new TSqlDialect(), polars: () => new PolarsDialect(), sparksql: () => new SparkSqlDialect() };

// A query: its text (or, `tree`, the tree a DAX query parses to); anything else, a SYNTAX error.
function query(q, tree = true) {
  if (typeof q === 'string' || (tree && q && typeof q === 'object')) return q;
  throw new DaxError(`a query is a text, not ${q === null ? 'null' : typeof q}`, { code: 'SYNTAX' });
}

export function createCompiler(input, options = {}) {
  // The options are the contract's (DESIGN.md, Contract): any other key, or a value of the wrong
  // kind, is an INPUT error. What the compiler passes itself (the blank row's, the aliases') is
  // added to a copy, never taken from the caller.
  options = { ...checkOptions('createCompiler', options, COMPILER) };
  // facts (factsCheck().read's plain data) is the orphans, trailingSpaces and mixedCase options as data.
  if (options.facts) {
    if (options.orphans || options.trailingSpaces || options.mixedCase) throw inputError('createCompiler: facts, or orphans, trailingSpaces and mixedCase: one of the two');
    const { orphans: o, trailingSpaces: s, mixedCase: m } = options.facts;
    if (o) options.orphans = r => (Object.hasOwn(o, r.key) ? o[r.key] : undefined);
    if (s) options.trailingSpaces = c => Object.hasOwn(s, c.key) && s[c.key] === true;
    if (m) options.mixedCase = r => (Object.hasOwn(m, r.key) ? m[r.key] : undefined);
    delete options.facts;
  }
  const model = input instanceof Model ? input : new Model(input);
  const dialect = options.dialect instanceof Dialect ? options.dialect : DIALECTS[options.dialect ?? 'duckdb']?.();
  if (!dialect) throw inputError(`createCompiler: no dialect ${options.dialect} (one of ${Object.keys(DIALECTS).join(', ')}, or a Dialect)`);
  const defaults = options;
  let merged = {};
  let state = compilerState(model, options);
  const sharePass = options.tableRows ? r => share(r, { tableRows: options.tableRows, model }) : share;
  const rollups = rollupSteps(model, options.tableRows);
  const unnestPipe = makeUnnested(sharePass, rollups);
  // A SQL query of a model with no DAX in it (sqlOnly: an Apache Ossie document of SQL alone)
  // compares text as the engine does: by its collation, binary on DuckDB unless default_collation
  // says otherwise. Any DAX, in the model or the query, and text is Power BI's throughout.
  const sqlText = model.sqlOnly;
  const sqlStandard = root => standard(root, { sqlText: true });
  const sqlUnnestPipe = sqlText ? makeUnnested(sharePass, rollups, sqlStandard) : unnestPipe;
  const sqlOptimize = sqlText ? pipe(PASSES.map(p => [p.name, p === standard ? sqlStandard : p])) : optimize;
  // The engine's pass, after the Substrait is read: a function the plan defines that the dialect
  // writes as its own (DuckDB's FORMAT) its arguments alone, and what only its definition read
  // pruned. (In place: the plan is the one just read.)
  const engine = plan => {
    const own = dialect.nativeFns;
    if (!own?.size) return plan;
    const seen = new Set();
    let found = false;
    const S = x => {
      if (!x || typeof x !== 'object' || seen.has(x)) return;
      seen.add(x);
      if (x.k === 'pop' && x.op === 'defined' && own.has(x.name)) { x.a[x.argc] = { k: 'lit', v: null, t: x.t, nn: false }; found = true; }
      if (x.k === 'exists') R(x.rel);
      else if (x.k === 'case') { x.w.forEach(([c, v]) => { S(c); S(v); }); S(x.e); } else x.a?.forEach(S);
    };
    const R = r => {
      if (seen.has(r)) return;
      seen.add(r);
      scalarsOf(r).forEach(S);
      kids(r).forEach(R);
    };
    R(plan);
    plan.defs?.forEach(d => R(d.rel));
    const prepared = dialect.prepareSql?.(plan) ?? plan;
    return found || prepared !== plan ? prune(prepared) : plan;
  };
  const finalize = (plan, columns, castOutput) => {
    const json = JSON.parse(JSON.stringify(toSubstrait(plan).plan));
    return readBack(engine(readSubstrait(json, model, { columns, castOutput })));
  };
  // Compare the same post-pass plans for SQL and export. Ties keep the split form.
  function choose(dax, make) {
    const { base } = state;
    const split = base.query(dax, make);
    if (!base.splitOne || dialect.splitOneGroup !== 'smaller') return split;
    const size = ps => ps.reduce((n, p) => n + p.size, 0);
    base.noSplit = true;
    try {
      const whole = base.query(dax, make);
      return size(whole) < size(split) ? whole : split;
    } finally { base.noSplit = false; }
  }
  const planned = (opts, render, mode = {}) => statements => statements.map(s => {
    const { base, calcColumn, calcTable, security } = state;
    const o = { ...opts, calcColumn, calcTable, security, daxDates: true };
    const lower = () => new Lowerer(model, o).query(s);
    const p = lower(), pass = opts.sqlText ? sqlUnnestPipe : unnestPipe;
    // Diagnostic pipelines need the untouched input. Score a separate lowering only
    // when a calculation group actually has two candidates.
    if (!mode.unnest && !mode.correlated && mode.optimize != null) {
      if (base.splitOne || base.noSplit) p.size = planSize(pass(lower().plan));
      if (mode.optimize) p.plan = (opts.sqlText ? sqlOptimize : optimize)(p.plan);
      return p;
    }
    const passed = pass(p.plan);
    const size = render || base.splitOne || base.noSplit ? planSize(passed) : 0;
    if (!render) return { ...p, plan: passed, size };
    const trimmed = trimScans(passed, state.padded);
    let probed = null;
    if (opts.probes) {
      const probeOpts = { ...o, aliasStart: 0, castOutput: false };
      const compileProbe = probePlan => {
        const fp = finalize(probePlan, [{ name: 'k', type: probePlan.items[0].expr.t }], false);
        return new PlanSql(model, dialect, probeOpts).query({ plan: fp, orderKeys: 0 });
      };
      probed = applyProbes(trimmed, { compileProbe, probes: opts.probes, ...(opts.maxKeys != null ? { maxKeys: opts.maxKeys } : {}) });
    }
    const rawPlan = probed ? probed.plan : trimmed;
    if (opts.limit) rawPlan.limit = opts.limit;
    const plan = finalize(rawPlan, p.columns, options.castOutput);
    const ps = new PlanSql(model, dialect, o);
    const sql = ps.query({ ...p, plan });
    // Its size (the smaller of a calculation group's two forms is kept): the plan's, after the passes.
    return { sql, ctes: ps.parts.ctes, body: ps.parts.body, aliases: ps.n, ordered: p.ordered, limited: !!opts.limit, columns: p.columns, size, ...(probed ? { probes: probed.probes } : {}) };
  });
  // `dax`: the query's text, or its tree (keyed by `key`, the text it was built from).
  // `extra`: options of this compilation only (aliasStart, probes, maxKeys, limit).
  function compileAll(dax, key = dax, extra = null) {
    query(dax);
    if (state.rolesError) throw semantic(state.rolesError);
    const opts = extra ? { ...options, ...extra } : options;
    // Parameters are read from the caller's live object and inlined into the SQL.
    const useCache = !extra?.probes && opts.params == null;
    if (useCache && extra) key = `${key}\u0000${JSON.stringify(extra, (_, v) => (typeof v === 'bigint' ? `${v}n` : v))}`;
    if (useCache) {
      const hit = state.cache.get(key);
      if (hit) return hit;
    }
    const out = choose(dax, planned(opts, true));
    if (useCache) {
      if (state.cache.size >= 500) state.cache.clear();
      state.cache.set(key, out);
    }
    return out;
  }
  // A SELECT over the model: the DAX query's tree it builds, compiled as DAX's is (no DAX text
  // between them), with its LIMIT and OFFSET.
  const sqlTranslator = new SqlTranslator(model, { sqlText });
  const statementTranslator = new SqlTranslator(model, { integerGrouping: true, sqlText });
  function translateSql(text, extra = null, translator = sqlTranslator) {
    const t = translator.translate(text);
    const limit = t.limit != null || t.offset != null ? { n: t.limit, offset: t.offset } : null;
    const key = translator === statementTranslator ? `STATEMENT ${text}` : `SQL ${text}`;
    const [out] = compileAll(t.query, key, limit || sqlText ? { ...(extra ?? {}), ...(limit ? { limit } : {}), ...(sqlText ? { sqlText } : {}) } : extra);
    return { ...t, out };
  }
  const compileSql = (text, extra = null) => translateSql(text, extra).out;
  // Any SQL with SELECTs over the model in it: each one's SQL in its place, the rest as written.
  // The model queries of a statement, each compiled, where they are in it: { whole, relations:
  // [{ start, end, arm, text, dax, sql, ctes, body, ordered }], aliases }. Aliases are numbered
  // from `aliases` on, so that queries of several models can share one WITH. A ? is numbered
  // across the statement ($n, the n-th), in the model's queries and out of them: `text` is the
  // statement so numbered, which the positions are of.
  function statementRelations(text, name = 'model', aliases = 0, extra = null) {
    query(text, false);
    text = numberMarkers(text);
    if (/^\s*(DEFINE|EVALUATE)\b/i.test(text)) throw new DaxError('SQL: a DAX query is not SQL', { code: 'ERROR' });
    const relation = t => {
      const ex = dialect.nestedWith ? extra : { ...(extra ?? {}), aliasStart: aliases };
      const { query, out } = translateSql(t, ex, statementTranslator);
      aliases = out.aliases;
      return { text: t, dax: printDaxQuery(query), sql: out.sql, ctes: out.ctes, body: out.body, ordered: out.ordered && !out.limited, ...(out.probes ? { probes: out.probes } : {}) };
    };
    const found = modelRelations(text, name);
    if (found.whole) return { whole: relation(text), relations: [], aliases, text };
    const relations = found.relations.map(r => ({ ...r, ...relation(r.text) }));
    return { whole: null, relations, aliases, text };
  }
  const mergeProbes = items => {
    const seen = new Map();
    for (const item of items) for (const p of item.probes ?? []) if (!seen.has(p.key)) seen.set(p.key, p);
    return [...seen.values()];
  };
  // Any SQL with SELECTs over the model in it: each one's SQL in its place, the rest as written.
  function compileStatement(text, name = 'model', o = {}) {
    const extra = o && Object.keys(checkOptions('compileStatement', o, COMPILE)).length ? o : null;
    const { whole, relations, text: numbered } = statementRelations(text, name, 0, extra);
    const out = whole ? [whole] : relations;
    return {
      sql: whole ? whole.sql : spliceStatement(numbered, relations, dialect),
      relations: out.map(({ text: t, dax, sql }) => ({ text: t, dax, sql })),
      ...(extra?.probes ? { probes: mergeProbes(out) } : {}),
    };
  }
  // One plan per EVALUATE. Only the diagnostic modes use a different pipeline.
  function plans(text, mode) {
    query(text);
    if (state.rolesError) throw semantic(state.rolesError);
    if (!isSqlQuery(text)) return choose(text, planned(options, false, mode));
    const t = sqlTranslator.translate(text);
    const [p] = choose(t.query, planned({ ...options, sqlText }, false, mode));
    if (t.limit != null || t.offset != null) p.plan.limit = { n: t.limit, offset: t.offset };
    return [sqlText ? { ...p, sqlText } : p];
  }
  // A measure's type alone: the type of its query's one column, as lowered (no SQL written).
  const measureTypes = new Map();
  const measureType = m => {
    if (!measureTypes.has(m)) {
      let t;
      if (m.window?.type) t = m.window.type;
      else try { t = onePlan(`EVALUATE ROW("v", [${m.name.replace(/]/g, ']]')}])`, { optimize: false }).columns[0].type; } catch { t = 'variant'; }
      measureTypes.set(m, TYPES.has(t) ? t : 'variant');
    }
    return measureTypes.get(m);
  };
  // A statement's plan -> { sql, columns } through the same Substrait readback as compile.
  const sqlOf = p => {
    const plan = finalize(trimScans(p.plan, state.padded), p.columns, options.castOutput);
    return { sql: new PlanSql(model, dialect, p.sqlText ? { ...options, sqlText } : options).query({ ...p, plan }), columns: p.columns };
  };
  const onePlan = (text, o) => {
    const out = plans(text, o);
    if (out.length !== 1) throw new DaxError(`the query has ${out.length} EVALUATE statements`);
    return out[0];
  };
  return {
    model,
    dialect,
    // One EVALUATE, or a SELECT over the model -> its query plan (plan.js, made by lower.js and
    // the passes/), the one compile writes its SQL from. { optimize: false }: before the passes.
    plan: (text, o = {}) => onePlan(text, checkOptions('plan', o, PLAN)).plan,
    // The query plan drawn as a tree, one per EVALUATE.
    explain: (text, o = {}) => plans(text, checkOptions('explain', o, PLAN)).map(p => drawPlan(p.plan)).join('\n\n'),
    // The query plan's SQL: { sql, columns }, as compile gives.
    // Its SQL is written from the plan as Substrait (substrait.js), read back (substrait-read.js):
    // nothing reaches the SQL that the Substrait does not carry (the plan as lowered, which
    // holds DAX's own functions, has no SQL).
    planSql(text, o = {}) {
      o = checkOptions('planSql', o, PLAN);
      if (o.optimize === false) throw new DaxError('planSql: the plan as lowered (DAX functions in it) has no Substrait, and so no SQL', { code: 'ERROR' });
      return sqlOf(onePlan(text, o));
    },
    // Each EVALUATE's planSql, in order, as compileAll gives: [{ sql, columns }]. Its options planSql's.
    planSqlAll(text, o = {}) {
      o = checkOptions('planSqlAll', o, PLAN);
      if (o.optimize === false) throw new DaxError('planSqlAll: the plan as lowered (DAX functions in it) has no Substrait, and so no SQL', { code: 'ERROR' });
      return plans(text, o).map(sqlOf);
    },
    // The query plan as a Substrait plan (substrait.js): { plan (its JSON form), dax (dax-sql's
    // functions it uses), columns }. o: optimize, inline, tableName, tableSchema.
    substrait(text, o = {}) {
      o = checkOptions('substrait', o, SUBSTRAIT);
      const p = onePlan(text, o);
      if (o.optimize === false) throw new DaxError('substrait: the plan as lowered (DAX functions in it) has no Substrait', { code: 'ERROR' });
      const result = toSubstrait(trimScans(p.plan, state.padded), o);
      if (result.dax.length && !o.duckdbExtensions) throw new DaxError(`substrait: this plan requires DAX extensions: ${result.dax.join(', ')}`, { code: 'ERROR' });
      return { ...result, columns: p.columns };
    },
    // One EVALUATE, or a SELECT over the model -> { sql, columns: [{ name, dax, type, lineage }] }.
    compile(dax, o = {}) {
      query(dax);
      const extra = o && Object.keys(checkOptions('compile', o, COMPILE)).length ? o : null;
      if (isSqlQuery(dax)) return compileSql(dax, extra);
      const out = compileAll(dax, dax, extra);
      if (out.length !== 1) throw new DaxError(`the query has ${out.length} EVALUATE statements; use compileAll`);
      return out[0];
    },
    // (Its key and extra arguments are the compiler's own: SQL's, and a statement's aliases.)
    compileAll(dax, o = {}) {
      const extra = o && Object.keys(checkOptions('compileAll', o, COMPILE)).length ? o : null;
      return compileAll(dax, dax, extra);
    },
    // Merge newly discovered data facts (orphans, trailingSpaces, mixedCase) into this compiler without
    // rebuilding Model or measureTypes. Publish the new state only after its role filters compile.
    setFacts(facts) {
      if (facts == null || typeof facts !== 'object' || Array.isArray(facts)) {
        throw inputError('setFacts: facts is { orphans: { key: true or false }, trailingSpaces: { key: true or false } }');
      }
      checkOptions('setFacts', { facts }, { facts: COMPILER.facts });
      const next = { ...options }, values = { ...merged };
      if (facts.orphans) {
        const o = values.orphans = { ...merged.orphans, ...facts.orphans };
        next.orphans = r => Object.hasOwn(o, r.key) ? o[r.key] : defaults.orphans?.(r);
      }
      if (facts.trailingSpaces) {
        const t = values.trailingSpaces = { ...merged.trailingSpaces, ...facts.trailingSpaces };
        next.trailingSpaces = c => Object.hasOwn(t, c.key) ? t[c.key] === true : defaults.trailingSpaces?.(c) === true;
      }
      if (facts.mixedCase) {
        const m = values.mixedCase = { ...merged.mixedCase, ...facts.mixedCase };
        next.mixedCase = r => Object.hasOwn(m, r.key) ? m[r.key] : defaults.mixedCase?.(r);
      }
      state = compilerState(model, next);
      options = next;
      merged = values;
    },
    // Swap the tableSource resolver in place without rebuilding Model, clearing only the SQL cache.
    setTableSource(fn) {
      if (fn != null && typeof fn !== 'function') throw inputError('setTableSource: tableSource is a function');
      if (fn == null) delete options.tableSource;
      else options.tableSource = fn;
      state.cache.clear();
    },
    ...factChecks(model, dialect, unnestPipe, finalize, () => ({ ...state, options }), createCompiler),
    // Any SQL in which a SELECT over the model (FROM `name`, 'model' by default) is a relation in
    // parentheses -> { sql, relations: [{ text, dax, sql }] }: each SELECT's SQL in its place, the
    // rest as written. A text that is one SELECT over the model is compiled whole.
    compileStatement,
    statementRelations,
    // Whether a text is a DAX query (it starts with DEFINE or EVALUATE).
    isDax: text => /^\s*(DEFINE|EVALUATE)\b/i.test(text),
    // Whether a text is a SELECT over the model, and the DAX query it stands for, with its
    // LIMIT and OFFSET ({ dax, limit, offset }).
    isSql,
    sqlToDax: text => {
      const { query, limit, offset } = sqlTranslator.translate(text);
      return { dax: printDaxQuery(query), limit, offset };
    },
    fieldParameters: () => fieldParameters(model),
    // The model as a host lists it (SHOW, DESCRIBE, a field list, a diagram), so it needs
    // nothing of the compiler's own objects: { name, description, aiContext, tables: [{ name, hidden, description, autoDate,
    // columns: [{ name, type, calculated, expression, nullable, unique, hidden, description,
    // formatString, displayFolder }] }], measures: [{ name, table, expression, formatString,
    // type, hidden, description, displayFolder }], relationships: [{ name, from: { table,
    // column }, to: { table, column }, fromCardinality, toCardinality, crossFilter, active }] }.
    // A measure's type is the one compile gives it alone (EVALUATE ROW("v", [m])), 'variant'
    // where it cannot be known (an error in it); worked out once for the compiler. autoDate: a
    // Power BI auto date/time table. A relationship of a table to itself is not active (DAX has
    // none).
    describe() {
      return {
        // The model's own: its name (the document's), description and aiContext, null when absent.
        name: model.name ?? null,
        description: model.description ?? null,
        aiContext: cloneAi(model.aiContext),
        tables: [...model.tables.values()].map(describeTable),
        measures: [...model.measures.values()].map(m => ({ name: m.name, table: m.table.name, expression: m.text, formatString: m.formatString ?? null,
          type: measureType(m), hidden: !!m.hidden, description: m.description ?? null, aiContext: cloneAi(m.aiContext), displayFolder: m.displayFolder ?? null })),
        relationships: model.relationships.map(r => ({ name: r.name, from: { table: r.from.table.name, column: r.from.name }, to: { table: r.to.table.name, column: r.to.name },
          fromCardinality: r.fromCard, toCardinality: r.toCard, crossFilter: r.cross, active: r.active })),
      };
    },
    // The tables whose filters reach a measure's table, as describe() lists them: the columns
    // that filter it (SHOW SEMANTIC DIMENSIONS ... FOR METRIC).
    dimensionsOf(measure) {
      const m = model.measures.get(String(measure).toLowerCase());
      if (!m) throw semantic(`the model has no measure ${measure}`);
      const state = model.state();
      return [...model.tables.values()].filter(t => model.reaches(t, m.table, state)).map(describeTable);
    },
    // The fields a field parameter's selection stands for (all of them without `labels`), in
    // its order: what Power BI puts in a visual's query in the parameter's place.
    expandFieldParameter(table, labels = null) {
      const p = fieldParameters(model).find(x => x.table.toLowerCase() === String(table).toLowerCase());
      if (!p) throw semantic(`'${table}' is not a field parameter`);
      const keep = labels && new Set([labels].flat().map(l => String(l).toLowerCase()));
      return p.fields.filter(f => !keep || keep.has(String(f.label).toLowerCase()));
    },
  };
}

// The contract's type names (DESIGN.md, Contract).
const TYPES = new Set(['int', 'double', 'decimal', 'string', 'datetime', 'bool', 'variant', 'blank']);

const cloneAi = v => (v != null ? JSON.parse(JSON.stringify(v)) : null);

// A table as describe() lists it.
const describeTable = t => ({ name: t.name, hidden: !!t.hidden, description: t.description ?? null, aiContext: cloneAi(t.aiContext), autoDate: !!t.autoDate,
  columns: t.columns.filter(c => !c.internal).map(c => ({ name: c.name, type: c.type, calculated: !!c.expr, expression: c.expr ?? null, nullable: !!c.nullable, unique: !!c.unique,
    hidden: !!c.hidden, description: c.description ?? null, aiContext: cloneAi(c.aiContext), formatString: c.formatString ?? null, displayFolder: c.displayFolder ?? null })) });

// The field parameters of the model: calculated tables like
//   { ("Sales", NAMEOF('Sales'[Sales Amount]), 0), ... }
// whose fields column Power BI marks (ParameterMetadata). Each field: its label, its DAX
// reference, its order, and whether it names a column or a measure.
function fieldParameters(model) {
  const out = [];
  for (const t of model.tables.values()) {
    const fieldsCol = t.columns.find(c => c.fieldParameter);
    if (!t.calc || !fieldsCol) continue;
    const ast = parseExpression(t.calc);
    if (ast.k !== 'table') continue;
    const at = c => Number(/Value(\d+)\]?$/i.exec(c.source)?.[1] ?? 0) - 1;
    const iField = at(fieldsCol);
    const labelCol = t.columns.find(c => at(c) === (iField === 0 ? 1 : 0));
    const orderCol = t.columns.find(c => c !== fieldsCol && c !== labelCol && at(c) >= 0);
    const cell = x => {
      if (x.k === 'str' || x.k === 'num') return x.k === 'num' ? Number(x.v) : x.v;
      if (x.k === 'call' && x.fn === 'NAMEOF' && x.args[0]?.k === 'col') return model.nameOf(x.args[0]);
      return null;
    };
    const fields = ast.rows.map(r => {
      const ref = cell(r[iField]);
      const m = /^'(.*)'\[(.*)\]$/.exec(ref ?? '');
      const isMeasure = m && model.measure(m[2]) && !model.findColumn(m[1], m[2]);
      return { label: labelCol ? cell(r[at(labelCol)]) : ref, ref, order: orderCol ? cell(r[at(orderCol)]) : null,
        kind: isMeasure ? 'measure' : 'column', name: m?.[2] ?? null, tableName: m?.[1] ?? null };
    }).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    out.push({ table: t.name, label: labelCol?.name ?? null, fields: fieldsCol.name, order: orderCol?.name ?? null, fields_: fields });
  }
  return out.map(p => ({ table: p.table, labelColumn: p.label, fieldsColumn: p.fields, orderColumn: p.order, fields: p.fields_ }));
}

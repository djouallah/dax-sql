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
//                  rows is a member the dimension lacks; true or undefined: it may hold one. It
//                  does not decide a table's blank row, which is the model's (above): Direct
//                  Lake has the row whatever the keys. Not a departure from DAX when it says what
//                  the data holds. orphanCheck() writes the statement that answers it for every
//                  relationship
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
import { Compiler } from './compiler.js';
import { parseExpression } from './parser.js';
import { DuckDBDialect } from './dialects/duckdb.js';
import { TSqlDialect } from './dialects/tsql.js';
import { PolarsDialect } from './dialects/polars.js';
import { SparkSqlDialect } from './dialects/sparksql.js';
import { Dialect } from './dialects/base.js';
import { newRow } from './ir.js';
import { DaxError, semantic, unsupported } from './errors.js';
import { Ctx } from './context.js';
import { SqlTranslator, isSql, isSqlQuery, printDaxQuery, modelRelations, spliceStatement, numberMarkers } from './sql.js';
import { Lowerer } from './lower.js';
import { PlanSql } from './plan-sql.js';
import { toSubstrait } from './substrait.js';
import { readSubstrait } from './substrait-read.js';
import { standard } from './passes/standard.js';
import { fuseApplies } from './passes/fuse-applies.js';
import { semijoins } from './passes/semijoins.js';
import { closed } from './passes/closed.js';
import { share } from './passes/share.js';
import { inline } from './passes/inline.js';
import { prune } from './passes/prune.js';
import { renames } from './passes/renames.js';
import { exact } from './passes/exact.js';
import { unnest, unnestWindows } from './passes/unnest.js';
import { fuse } from './passes/fuse.js';
import { joins } from './passes/joins.js';
import { outer } from './passes/outer.js';
import { trimScans, paddedOf, LOAD_TEXT, FIRST_DAY } from './passes/trim.js';
import { ownRows } from './passes/own-rows.js';
import { rollup } from './passes/rollup.js';
import { applyProbes } from './passes/probes.js';
import * as P from './plan.js';
import { kids, scalarsOf } from './passes/decorrelate.js';
import { pipe, checked, checking } from './check.js';
// The correlated plan: the plan before decorrelation, its scalars standard, its measures fused,
// a subtree held more than once one definition.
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
const makeCorrelated = (sharePass, rollupPass = rollup, standardPass = standard) => pipe([['ownRows', ownRows], ['fuseApplies', fuseApplies], ['standard', standardPass], ['unnestWindows', unnestWindows], ['closed', closed], ['semijoins', semijoins], ['outer', outer], ['prune', prune], ['joins', joins], ['rollup', rollupPass], ['outer', r => outer(r, true)], ['share', sharePass], ['inline', inline], ['renames', renames], ['share', sharePass], ['inline', inline], ['renames', renames], ['prune', prune], ['exact', exact]]);
const makeUnnested = (sharePass, rollupPass = rollup, standardPass = standard) => pipe([['ownRows', ownRows], ['fuseApplies', fuseApplies], ['standard', standardPass], ['unnest', unnest], ['joins', joins], ['fuse', fuse], ['outer', outer], ['prune', prune], ['joins', joins], ['rollup', rollupPass], ['outer', r => outer(r, true)], ['share', sharePass], ['inline', inline], ['renames', renames], ['share', sharePass], ['inline', inline], ['renames', renames], ['prune', prune], ['exact', exact]]);
const correlated = makeCorrelated(share);
// The correlated plan unnested (passes/unnest.js), for an engine that does not unnest: no apply,
// no correlated EXISTS; the σ over × it leaves joins, the measures over the same rows one grouping.
const unnested = makeUnnested(share);
// The plan read back from Substrait, checked as any pass's (DAXSQL_CHECK).
const readBack = checked('the Substrait read back', x => x, { final: true });
import { explain as drawPlan } from './explain.js';
import { optimize, PASSES } from './passes/index.js';
import { checkOptions, input as inputError, COMPILER, PLAN, SUBSTRAIT, FACTS_CHECK, ORPHAN_CHECK, COMPILE } from './options.js';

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
  // facts (factsCheck().read's plain data) is the orphans and trailingSpaces options as data.
  if (options.facts) {
    if (options.orphans || options.trailingSpaces) throw inputError('createCompiler: facts, or orphans and trailingSpaces: one of the two');
    const { orphans: o, trailingSpaces: s } = options.facts;
    if (o) options.orphans = r => (Object.hasOwn(o, r.key) ? o[r.key] : undefined);
    if (s) options.trailingSpaces = c => Object.hasOwn(s, c.key) && s[c.key] === true;
    delete options.facts;
  }
  const model = input instanceof Model ? input : new Model(input);
  const dialect = options.dialect instanceof Dialect ? options.dialect : DIALECTS[options.dialect ?? 'duckdb']?.();
  if (!dialect) throw inputError(`createCompiler: no dialect ${options.dialect} (one of ${Object.keys(DIALECTS).join(', ')}, or a Dialect)`);
  const base = new Compiler(model, { ...options, duckdbSemantics: dialect.name === 'duckdb', variantType: !!dialect.variantType, daxDates: true, financialFns: dialect.financialFns ?? false, daxFns: dialect.daxFns });

  // A calculated column: its expression on a row of its table, in an empty filter context.
  const calc = new Map();
  const calcColumn = col => {
    // One the query defines (DEFINE COLUMN) was compiled with the query.
    if (col.query) return col.query;
    let c = calc.get(col);
    if (!c) {
      const row = newRow(col.table.columns.filter(x => !x.query).map(x => ({ name: x.name, lineage: x, t: x.type })), 'scan', { base: col.table });
      calc.set(col, { busy: true });
      let ast;
      try { ast = parseExpression(col.expr); } catch (e) {
        calc.delete(col);
        if (e instanceof DaxError) e.message = `calculated column '${col.table.name}'[${col.name}]: ${e.message}`;
        throw e;
      }
      try { c = { row, expr: base.scalar(ast, base.env({ rows: [row] })) }; } catch (e) { calc.delete(col); throw e; }
      calc.set(col, c);
    }
    if (c.busy) throw new DaxError(`calculated column '${col.table.name}'[${col.name}] refers to itself`);
    return c;
  };

  // A calculated table: its expression in an empty filter context.
  const tables = new Map();
  const calcTable = table => {
    // A table the query defines: its expression compiled with the query (Compiler.compile).
    if (table.queryIr) return table.queryIr;
    let t = tables.get(table);
    if (t === 'busy') throw new DaxError(`calculated table '${table.name}' refers to itself`);
    if (!t) {
      tables.set(table, 'busy');
      try { t = base.table(parseExpression(table.calc), base.env()); } catch (e) {
        tables.delete(table);
        if (e instanceof DaxError) e.message = `calculated table '${table.name}': ${e.message}`;
        throw e;
      }
      tables.set(table, t);
    }
    return t;
  };

  // Row-level security: each role's table filters, as predicates on a row of their table.
  const roleNames = options.roles == null ? [] : [options.roles].flat();
  const security = roleNames.map(name => {
    const role = model.roles.find(r => r.name.toLowerCase() === String(name).toLowerCase());
    if (!role) throw semantic(`the model has no role ${name}`);
    return {
      name: role.name,
      filters: role.filters.map(f => {
        const row = newRow(f.table.columns.map(x => ({ name: x.name, lineage: x, t: x.type })), 'scan', { base: f.table });
        let ast;
        try { ast = parseExpression(f.text); } catch (e) {
          if (e instanceof DaxError) e.message = `role ${role.name}, '${f.table.name}': ${e.message}`;
          throw e;
        }
        return { table: f.table, row, pred: base.scalar(ast, base.env({ rows: [row] })) };
      }),
    };
  }).map(role => ({
    ...role,
    // As a filter context: each table filter a predicate on its table's columns, moving along
    // the relationships as security does.
    ctx: new Ctx(role.filters.map(f => ({ kind: 'pred', cols: f.table.columns, row: f.row, pred: f.pred })),
      { security: true, active: new Map(), cross: new Map() }),
  }));

  // Object-level security: what every role hides (one shows what another hides), as the names a
  // query writes see it (Model.fork). Roles that hide objects together with others that filter
  // rows are an error in Power BI; one role can do both.
  const roles = roleNames.map(name => model.roles.find(r => r.name.toLowerCase() === String(name).toLowerCase()));
  // The error is a query's, as in Power BI: the compiler is made, each query refused.
  const rolesError = roles.length > 1 && roles.some(r => r.hidden.length) && roles.some(r => r.filters.length)
    ? 'The combination of active roles results in a dynamic security configuration that is currently not supported' : null;
  if (roles.length && roles.every(r => r.hidden.length)) {
    const hides = (r, t, c) => r.hidden.some(h => h.table === t || (c && h.column === c));
    base.hidden = {
      tables: new Set([...model.tables.values()].filter(t => roles.every(r => hides(r, t)))),
      columns: new Set([...model.tables.values()].flatMap(t => t.columns).filter(c => roles.every(r => hides(r, c.table, c)))),
    };
  }

  const cache = new Map();
  // Every dialect's SQL is the query plan's (lower.js). When DAXSQL_CHECK is enabled, it round-trips
  // through Substrait JSON (substrait.js -> substrait-read.js) to verify nothing reaches SQL that
  // Substrait does not carry; when unset (QuickJS / production hosts), skip the JSON round-trip.
  const sharePass = options.tableRows ? r => share(r, { tableRows: options.tableRows, model }) : share;
  const rollupPass = r => rollup(r, { model, tableRows: options.tableRows });
  const corrPipe = makeCorrelated(sharePass, rollupPass);
  const unnestPipe = makeUnnested(sharePass, rollupPass);
  const pipeline = dialect.name === 'duckdb' ? corrPipe : unnestPipe;
  // A SQL query of a model with no DAX in it (sqlOnly: an Apache Ossie document of SQL alone)
  // compares text as the engine does: by its collation, binary on DuckDB unless default_collation
  // says otherwise. Any DAX, in the model or the query, and text is Power BI's throughout.
  const sqlText = model.sqlOnly && dialect.engineText;
  const sqlStandard = root => standard(root, { sqlText: true });
  const sqlCorrPipe = sqlText ? makeCorrelated(sharePass, rollupPass, sqlStandard) : corrPipe;
  const sqlUnnestPipe = sqlText ? makeUnnested(sharePass, rollupPass, sqlStandard) : unnestPipe;
  const sqlOptimize = sqlText ? pipe(PASSES.map(p => [p.name, p === standard ? sqlStandard : p])) : optimize;
  const sqlPipeline = dialect.name === 'duckdb' ? sqlCorrPipe : sqlUnnestPipe;
  // The text columns the caller says hold trailing spaces, read trimmed (passes/trim.js).
  let padded = paddedOf(options);
  const baseOrphans = options.orphans, baseTrailing = options.trailingSpaces;
  const mergedOrphans = {}, mergedTrailing = {};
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
    return found ? prune(plan) : plan;
  };
  const finalize = (plan, columns, castOutput) => (checking
    ? readBack(engine(readSubstrait(JSON.parse(JSON.stringify(toSubstrait(plan).plan)), model, { columns, castOutput })))
    : engine(plan));
  const planned = opts => statements => statements.map(s => {
    const o = { ...opts, calcColumn, calcTable, security, duckdbSemantics: dialect.name === 'duckdb', variantType: !!dialect.variantType, daxDates: true, financialFns: dialect.financialFns ?? false, daxFns: dialect.daxFns };
    const lw = new Lowerer(model, o), p = lw.query(s);
    const passed = (opts.sqlText ? sqlPipeline : pipeline)(p.plan);
    const size = planSize(passed);
    const trimmed = trimScans(passed, padded);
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
    if (rolesError) throw semantic(rolesError);
    const opts = extra ? { ...options, ...extra } : options;
    // Parameters are read from the caller's live object and inlined into the SQL.
    const useCache = !extra?.probes && opts.params == null;
    if (useCache && extra) key = `${key}\u0000${JSON.stringify(extra, (_, v) => (typeof v === 'bigint' ? `${v}n` : v))}`;
    if (useCache) {
      const hit = cache.get(key);
      if (hit) return hit;
    }
    const make = planned(opts);
    let out = base.query(dax, make);
    if (base.splitOne && dialect.splitOneGroup === 'smaller') {
      // The smaller: the plan's size (as plans keeps), else the SQL's.
      const size = o => o.reduce((n, x) => n + (x.size ?? (x.sql ?? '').length), 0);
      base.noSplit = true;
      try {
        const whole = base.query(dax, make);
        if (size(whole) < size(out)) out = whole;
      } finally { base.noSplit = false; }
    }
    if (useCache) {
      if (cache.size >= 500) cache.clear();
      cache.set(key, out);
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
  // The query plan: what an engine has to do for the query, as relational algebra (lower.js),
  // with no rewrite; one per EVALUATE. -> [{ plan, columns, ordered }]
  function plans(text) {
    query(text);
    if (rolesError) throw semantic(rolesError);
    const opts = { ...options, calcColumn, calcTable, security, duckdbSemantics: dialect.name === 'duckdb', variantType: !!dialect.variantType, daxDates: true, financialFns: dialect.financialFns ?? false, daxFns: dialect.daxFns };
    // A table's blank row is the model's (Direct Lake's: a relationship that does not rely on
    // integrity), whatever tables the statement reads.
    const lower1 = q => base.query(q, statements => statements.map(s => new Lowerer(model, opts).query(s)));
    // SUMMARIZECOLUMNS by one calculation group's column: a level for each item, or one for all
    // of them; the smaller plan, as compileAll keeps the smaller SQL.
    const lower = q => {
      const out = lower1(q);
      if (!base.splitOne) return out;
      base.noSplit = true;
      try {
        const whole = lower1(q);
        const size = ps => ps.reduce((n, p) => n + planSize(p.plan), 0);
        return size(whole) < size(out) ? whole : out;
      } finally { base.noSplit = false; }
    };
    if (!isSqlQuery(text)) return lower(text);
    const t = sqlTranslator.translate(text);
    const [p] = lower(t.query);
    if (t.limit != null || t.offset != null) p.plan.limit = { n: t.limit, offset: t.offset };
    return [sqlText ? { ...p, sqlText } : p];
  }
  // The plan a call asks for: { unnest }, { correlated }, { optimize: false } (as lowered), or optimized.
  const pick = ({ plan, sqlText }, o) => (o.unnest ? (sqlText ? sqlUnnestPipe : unnestPipe)(plan) : o.correlated ? (sqlText ? sqlCorrPipe : corrPipe)(plan)
    : o.optimize === false ? plan : (sqlText ? sqlOptimize : optimize)(plan));
  // A measure's type alone: the type of its query's one column, as lowered (no SQL written).
  const measureTypes = new Map();
  const measureType = m => {
    if (!measureTypes.has(m)) {
      let t;
      if (m.window?.type) t = m.window.type;
      else try { t = onePlan(`EVALUATE ROW("v", [${m.name.replace(/]/g, ']]')}])`).columns[0].type; } catch { t = 'variant'; }
      measureTypes.set(m, TYPES.has(t) ? t : 'variant');
    }
    return measureTypes.get(m);
  };
  // The incremental facts check (#40): given the last answers (`previous`), what happened to each
  // table since (`changes`: 'same', 'appended' (rows only added: rowsAdded(table) names them),
  // 'kept' (rewritten with every row it had), else 'other'), the answers that still hold
  // (`settled`) and one statement for the rest. A table not in changes is 'other'.
  //   orphans, true (keys missing):  hold when the many side kept its rows (same, appended, kept)
  //                                  and the one side is the same; else checked again
  //   orphans, false (none missing): hold when the one side kept its rows and the many side is the
  //                                  same; the many side appended: its added rows checked against
  //                                  the whole one side; else checked again
  //   trailing spaces (and text past 32,764 characters), true: hold when the table kept its rows;
  //                                  false: hold when the table is the same; appended: its added
  //                                  rows checked; else checked again
  // A table read whole by one fact and by its added rows in another is read whole for both (one
  // statement reads a table one way). A fact with no previous answer is checked.
  function incremental(opts) {
    const lc = v => String(v).toLowerCase();
    // A compiler of this model and these options, some of them changed.
    const createCompilerFrom = extra => createCompiler(model, { ...options, ...extra });
    const change = t => opts.changes?.[Object.keys(opts.changes ?? {}).find(k => lc(k) === lc(t))] ?? 'other';
    const keptRows = c => c === 'same' || c === 'appended' || c === 'kept';
    const full = createCompilerFrom({}).factsCheck({ ...(opts.tables ? { tables: opts.tables } : {}), ...(opts.only ? { only: opts.only } : {}) });
    const prev = { orphans: opts.previous?.orphans ?? {}, trailingSpaces: opts.previous?.trailingSpaces ?? {} };
    const settled = { orphans: {}, trailingSpaces: {} };
    const check = [], addedOf = new Map();   // key -> table read by its added rows
    const rels = new Map();
    for (const [key, ts] of Object.entries(full.tables.orphans)) {
      const [manyName, oneName] = [key.split('|')[1], ts.find(t => lc(t) !== lc(key.split('|')[1])) ?? ts[0]];
      const p = prev.orphans[key], cm = change(manyName), co = change(oneName);
      if (p === true && keptRows(cm) && co === 'same') settled.orphans[key] = true;
      else if (p === false && keptRows(co) && cm === 'same') settled.orphans[key] = false;
      else if (p === false && keptRows(co) && cm === 'appended' && opts.rowsAdded) { check.push(key); addedOf.set(key, manyName); }
      else check.push(key);
      rels.set(key, { manyName, oneName });
    }
    for (const [key, [table]] of Object.entries(full.tables.trailingSpaces)) {
      const p = prev.trailingSpaces[key], c = change(table);
      if (p === true && keptRows(c)) settled.trailingSpaces[key] = true;
      else if (p === false && c === 'same') settled.trailingSpaces[key] = false;
      else if (p === false && c === 'appended' && opts.rowsAdded) { check.push(key); addedOf.set(key, table); }
      else check.push(key);
    }
    // A table read by its added rows only when no fact to check reads it whole.
    const readsWhole = new Set();
    for (const key of check) {
      const tables = full.tables.orphans[key] ?? full.tables.trailingSpaces[key];
      for (const t of tables) if (lc(addedOf.get(key) ?? '') !== lc(t)) readsWhole.add(lc(t));
    }
    const added = new Set([...addedOf.values()].map(lc).filter(t => !readsWhole.has(t)));
    const tableSource = options.tableSource;
    const sub = check.length
      ? createCompilerFrom({ tableSource: t => (added.has(lc(t.name)) ? opts.rowsAdded(t) : tableSource ? tableSource(t) : undefined) })
        .factsCheck({ ...(opts.tables ? { tables: opts.tables } : {}), only: check })
      : null;
    const tables = { orphans: {}, trailingSpaces: {} };
    for (const k of check) for (const kind of ['orphans', 'trailingSpaces']) if (full.tables[kind][k]) tables[kind][k] = full.tables[kind][k];
    return {
      settled,
      sql: sub?.sql ?? null,
      tables,
      // Which checked facts read a table by its added rows: { [key]: table }.
      added: Object.fromEntries(check.filter(k => addedOf.has(k) && added.has(lc(addedOf.get(k)))).map(k => [k, addedOf.get(k)])),
      read(row) {
        const got = sub ? sub.read(row) : { orphans: {}, trailingSpaces: {} };
        const out = { orphans: { ...settled.orphans }, trailingSpaces: { ...settled.trailingSpaces } };
        // (A fact checked on the added rows only had none before: none there is none, some is some.)
        for (const [k, v] of Object.entries(got.orphans)) out.orphans[k] = v;
        for (const [k, v] of Object.entries(got.trailingSpaces)) out.trailingSpaces[k] = v;
        if (got.orphanSample) out.orphanSample = got.orphanSample;
        return out;
      },
    };
  }
  // The trailing spaces test of each stored text column: { items, columns } (trailingSpacesCheck).
  const trailingParts = (keep = () => true, want = () => true) => {
    const columns = [], items = [];
    for (const t of model.tables.values()) {
      if (t.calc || t.calcGroup || !keep(t)) continue;
      for (const c of t.columns) {
        if (c.expr || (c.type !== 'string' && c.type !== 'datetime') || !want(`${t.name}|${c.name}`)) continue;
        const scan = P.scan(t), col = scan.cols.find(x => x.lineage === c);
        if (!col) continue;
        if (c.type === 'datetime') {
          // A date before Power BI's first day (FIRST_DAY, trim.js): Direct Lake does not load the column.
          const old = P.cmp('lt', P.ref(col), { k: 'lit', v: FIRST_DAY, t: 'datetime', nn: true });
          items.push({ name: `s${items.length}`, expr: P.exists(P.select(scan, old)), by: null, cast: null });
          columns.push({ key: `${t.name}|${c.name}`, table: t.name, column: c.name });
          continue;
        }
        // A value past the longest text Power BI keeps (LOAD_TEXT, trim.js).
        const long = P.cmp('gt', { k: 'pop', op: 'call', name: 'length', a: [P.ref(col)], t: 'int', nn: false }, { k: 'lit', v: LOAD_TEXT, t: 'int', nn: true });
        // (Trailing spaces are kept, as Direct Lake keeps them: only a value past LOAD_TEXT counts.)
        items.push({ name: `s${items.length}`, expr: P.exists(P.select(scan, long)), by: null, cast: null });
        columns.push({ key: `${t.name}|${c.name}`, table: t.name, column: c.name });
      }
    }
    return { items, columns };
  };
  // A statement's plan -> { sql, columns }: written as Substrait and read back when DAXSQL_CHECK is set.
  const sqlOf = (p, o) => {
    const plan = finalize(trimScans(pick(p, o), padded), p.columns, options.castOutput);
    return { sql: new PlanSql(model, dialect, p.sqlText ? { ...options, sqlText } : options).query({ ...p, plan }), columns: p.columns };
  };
  const onePlan = text => {
    const out = plans(text);
    if (out.length !== 1) throw new DaxError(`the query has ${out.length} EVALUATE statements`);
    return out[0];
  };
  return {
    model,
    dialect,
    // One EVALUATE, or a SELECT over the model -> its query plan (plan.js, made by lower.js and
    // the passes/). { optimize: false }: before the passes (the reference CI checks them with).
    plan: (text, o = {}) => pick(onePlan(text), checkOptions('plan', o, PLAN)),
    // The query plan drawn as a tree, one per EVALUATE.
    explain: (text, o = {}) => { o = checkOptions('explain', o, PLAN); return plans(text).map(p => drawPlan(pick(p, o))).join('\n\n'); },
    // The query plan's SQL: { sql, columns }, as compile gives.
    // correlated: the plan before decorrelation, its scalars standard (its applies LATERAL or
    // scalar subqueries, its EXISTS EXISTS: for an engine that unnests them, as DuckDB does).
    // Its SQL is written from the plan as Substrait (substrait.js), read back (substrait-read.js):
    // nothing reaches the SQL that the Substrait does not carry (the plan as lowered, which
    // holds DAX's own functions, has no SQL).
    planSql(text, o = {}) {
      o = checkOptions('planSql', o, PLAN);
      if (o.optimize === false) throw new DaxError('planSql: the plan as lowered (DAX functions in it) has no Substrait, and so no SQL', { code: 'ERROR' });
      return sqlOf(onePlan(text), o);
    },
    // Each EVALUATE's planSql, in order, as compileAll gives: [{ sql, columns }]. Its options planSql's.
    planSqlAll(text, o = {}) {
      o = checkOptions('planSqlAll', o, PLAN);
      if (o.optimize === false) throw new DaxError('planSqlAll: the plan as lowered (DAX functions in it) has no Substrait, and so no SQL', { code: 'ERROR' });
      return plans(text).map(p => sqlOf(p, o));
    },
    // The query plan as a Substrait plan (substrait.js): { plan (its JSON form), dax (dax-sql's
    // functions it uses), columns }. o: optimize, inline, tableName, tableSchema.
    substrait(text, o = {}) {
      o = checkOptions('substrait', o, SUBSTRAIT);
      const p = onePlan(text);
      // unnest, correlated, or optimized: the plan planSql writes its SQL from.
      if (o.optimize === false) throw new DaxError('substrait: the plan as lowered (DAX functions in it) has no Substrait', { code: 'ERROR' });
      const result = toSubstrait(trimScans(pick(p, o), padded), o);
      if (result.dax.length && !o.duckdbExtensions) throw new DaxError(`substrait: this plan requires DuckDB extensions: ${result.dax.join(', ')}`, { code: 'ERROR' });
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
    // Merge newly discovered data facts (orphans, trailingSpaces) into this compiler without
    // rebuilding Model or measureTypes, clearing only the compiled SQL cache.
    setFacts(facts) {
      if (facts == null || typeof facts !== 'object' || Array.isArray(facts)) {
        throw inputError('setFacts: facts is { orphans: { key: true or false }, trailingSpaces: { key: true or false } }');
      }
      checkOptions('setFacts', { facts }, { facts: COMPILER.facts });
      if (facts.orphans) {
        Object.assign(mergedOrphans, facts.orphans);
        options.orphans = r => (Object.hasOwn(mergedOrphans, r.key) ? mergedOrphans[r.key] : baseOrphans?.(r));
      }
      if (facts.trailingSpaces) {
        Object.assign(mergedTrailing, facts.trailingSpaces);
        options.trailingSpaces = c => (Object.hasOwn(mergedTrailing, c.key) ? mergedTrailing[c.key] === true : baseTrailing?.(c) === true);
        padded = paddedOf(options);
        base.options.trailingSpaces = options.trailingSpaces;
        base.padded = null;
        calc.clear();
        tables.clear();
      }
      cache.clear();
    },
    // Swap the tableSource resolver in place without rebuilding Model, clearing only the SQL cache.
    setTableSource(fn) {
      if (fn != null && typeof fn !== 'function') throw inputError('setTableSource: tableSource is a function');
      if (fn == null) delete options.tableSource;
      else options.tableSource = fn;
      cache.clear();
    },
    // The orphans option's answers, as one statement to run on the data: { sql, rels }. sql is a
    // SELECT of one row, a boolean column for each entry of rels (true: that relationship's many
    // side holds a key its one side lacks, a NULL or empty one too); rels are what orphans
    // receives ({ key, name, many, one }), so a caller keys its answers by rel.key. In this
    // compiler's dialect and with its tableSource. It reads the tables as the blank row's own test
    // does: without row-level security. A relationship on a calculated column is not listed.
    // `only`: check only the listed relationship keys.
    orphanCheck(opts) {
      opts = checkOptions('orphanCheck', opts, ORPHAN_CHECK);
      const o = { ...options, calcColumn, calcTable, security };
      let want = () => true;
      if (opts.only != null) {
        const all = new Set(new Lowerer(model, o).orphanCheck().rels.map(r => r.key));
        for (const k of opts.only) if (!all.has(k)) throw inputError(`orphanCheck: no relationship ${k} (only takes keys of orphanCheck().rels)`);
        const set = new Set(opts.only);
        want = k => set.has(k);
      }
      const p = new Lowerer(model, o).orphanCheck(() => true, want);
      const plan = finalize(trimScans(pipeline(p.plan), padded), p.columns, false);
      return { sql: new PlanSql(model, dialect, o).query({ ...p, plan }), rels: p.rels };
    },
    // The trailingSpaces option's answers, as one statement to run on the data: { sql, columns }.
    // sql is a SELECT of one row, a boolean for each entry of columns ({ key, table, column }, what
    // trailingSpaces receives): true where a value of that text column ends in a space. In this
    // compiler's dialect and with its tableSource; without row-level security. Calculated
    // tables, calculation groups and calculated columns are not listed.
    trailingSpacesCheck() {
      const { items, columns } = trailingParts();
      const p = { plan: P.output(P.oneRow(), items, [], []), ordered: false, columns: items.map(i => ({ name: i.name, dax: null, type: 'bool', lineage: null })) };
      const plan = finalize(pipeline(p.plan), p.columns, false);
      return { sql: new PlanSql(model, dialect, options).query({ ...p, plan }), columns };
    },
    // Both checks in one statement, and what its row says as plain data (the facts option):
    // { sql, read(row) -> facts, tables }. sql is one SELECT of one row: the orphans test of each
    // relationship (as orphanCheck's) and the trailing spaces test of each text column (as
    // trailingSpacesCheck's, of the values as stored), so an engine can share the tables' scans.
    // read takes that row, an array or an object by column, its values booleans or 'true' /
    // 'false' text, and gives { orphans: { [rel.key]: bool }, trailingSpaces: { [column.key]:
    // true } } (a value that is neither is no answer: tested in the SQL). tables: the tables each
    // answer reads, { orphans: { [key]: [tables] }, trailingSpaces: { [key]: [table] } }, so a host
    // ties the facts to the snapshots it read. dax-sql runs nothing: the host runs sql.
    // `tables`: the model tables the host vouches for (its pinned snapshots); only the facts that
    // read nothing else are checked and read. A name the model lacks is an INPUT error. When no
    // fact is left, sql is null: nothing to run, and read gives no answer.
    // `only`: the fact keys to check (the keys of `tables`), the rest left out; a key the model has
    // no fact of is an INPUT error. read() gives each checked relationship true or false, each
    // checked text column true or false (absent: no answer), and orphanSample (when any relationship
    // has orphans): for each such relationship, up to 5 of its missing keys as text, so that a host can test those alone when
    // the one side changes.
    factsCheck(opts) {
      opts = checkOptions('factsCheck', opts, FACTS_CHECK);
      if (opts.previous || opts.changes) return incremental(opts);
      let keep = () => true;
      if (opts.tables != null) {
        for (const n of opts.tables) if (!model.hasTable(n)) throw inputError(`factsCheck: the model has no table ${n}`);
        const named = new Set(opts.tables.map(n => model.table(n)));
        keep = t => named.has(t);
      }
      const o = { ...options, calcColumn, calcTable, security };
      const only = opts.only ? new Set(opts.only) : null;
      if (only) {
        const all = new Set([...new Lowerer(model, o).orphanCheck(keep).rels.map(r => r.key), ...trailingParts(keep).columns.map(c => c.key)]);
        for (const k of only) if (!all.has(k)) throw inputError(`factsCheck: no fact ${k} (only takes the keys of factsCheck().tables)`);
      }
      const want = k => !only || only.has(k);
      const op = new Lowerer(model, o).orphanCheck(keep, want, 5), tp = trailingParts(t => keep(t), want);
      if (!op.rels.length && !tp.columns.length) {
        return { sql: null, tables: { orphans: {}, trailingSpaces: {} }, read: () => ({ orphans: {}, trailingSpaces: {} }) };
      }
      // Each half through the passes alone: the orphans' keys read trimmed where trailingSpaces
      // says (as Power BI loads them), the trailing spaces' values as stored.
      const a = trimScans(pipeline(op.plan), padded), b = pipeline(P.output(P.oneRow(), tp.items, [], []));
      const items = [...a.items, ...b.items];
      const columns = items.map(i => ({ name: i.name, dax: null, type: /^sample\d/.test(i.name) ? 'string' : 'bool', lineage: null }));
      const joined = { ...a, items, defs: [...(a.defs ?? []), ...(b.defs ?? [])] };
      const plan = finalize(joined, columns, false);
      const sql = new PlanSql(model, dialect, o).query({ plan, ordered: false, columns });
      const rels = op.rels, cols = tp.columns, names = columns.map(c => c.name), tpNames = b.items.map(i => i.name);
      const answer = v => (v === true || v === false ? v
        : typeof v === 'string' && /^\s*(true|false)\s*$/i.test(v) ? /true/i.test(v) : undefined);
      return {
        sql,
        tables: {
          orphans: Object.fromEntries(rels.map(r => [r.key, [...new Set([r.many.table, r.one.table])]])),
          trailingSpaces: Object.fromEntries(cols.map(c => [c.key, [c.table]])),
        },
        read(row) {
          if (row === null || typeof row !== 'object') throw inputError('factsCheck().read: the row is an array or an object by column');
          if (Array.isArray(row) && row.length !== names.length) throw inputError(`factsCheck().read: the row has ${row.length} values, the statement ${names.length}`);
          const at = i => answer(Array.isArray(row) ? row[i] : row[names[i]]);
          const facts = { orphans: {}, trailingSpaces: {}, orphanSample: {} };
          const raw = i => (Array.isArray(row) ? row[i] : row[names[i]]);
          const sampleAt = names.findIndex(n => /^sample\d/.test(n));
          rels.forEach((r, i) => {
            const v = at(i);
            if (v !== undefined) facts.orphans[r.key] = v;
            const s = sampleAt >= 0 ? raw(sampleAt + i) : null;
            if (v === true && typeof s === 'string' && s !== '') facts.orphanSample[r.key] = s.split('\u001f');
          });
          // Each checked text column true or false; absent when the row gave no answer for it.
          const at2 = j => answer(raw(names.indexOf(tpNames[j])));
          cols.forEach((c, j) => { const v = at2(j); if (v !== undefined) facts.trailingSpaces[c.key] = v; });
          // (orphanSample only when there is one: no orphans, no key of it.)
          if (!Object.keys(facts.orphanSample).length) delete facts.orphanSample;
          return facts;
        },
      };
    },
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

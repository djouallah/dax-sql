// A query plan (plan.js) -> one dialect's SQL. Every relation is a SELECT whose columns are
// named by their ids (_c<id>), unique in the query, so a column is read by its name wherever it
// is: in the SELECT over its relation, or in a subquery correlated to it. The plan's scalars are
// standard (passes/standard.js: DAX's rules for blanks are in the plan already); each is written
// through the dialect's methods. No rewrite: the SQL says what the plan says.
import * as P from './plan.js';
import { isCondOp } from './plan.js';
import { asciiUpper, isNum, qualifiedName } from './ir.js';
import { caseHint, orphanHint } from './model.js';
import { free, refsOf } from './passes/decorrelate.js';
import { DaxError } from './errors.js';
import { oldDatesOf, OLD_DATE, LOAD_TEXT } from './passes/trim.js';
// The longest conditions a DAX error is written under (an engine that computes every branch).
const GUARDS = 4000;

const EMPTY = new Map();
const MANY = 'A table of multiple values was supplied where a single value was expected.';
const nanOps = new Set(['eq', 'ne', 'lt', 'le', 'gt', 'ge']);
const textComparisons = new Set(['eq', 'ne', 'key', 'in', 'lt', 'le', 'gt', 'ge']), equalities = new Set(['eq', 'ne', 'key', 'in']);
const lc = s => String(s).toLowerCase();
// Whether a column of relation r holds a model column's values as stored (read through references
// alone), or may (a relation not traced). Text that a query makes (a constant, a VALUES row, an
// expression) is not: Power BI groups it as it compares it, whatever the case of its ASCII letters.
// Direct Lake raises for a sorted LEFT at the load limit whether the query
// or trimScans supplied it. Appending empty text preserves that boundary.
function cutExpr(r, x) {
  if (x.k === 'ref') return cut(r, x.col);
  if (x.k !== 'pop') return false;
  if (x.op === 'call' && x.name === 'left' && x.a[1]?.k === 'lit' && x.a[1].v === LOAD_TEXT && x.a[0]?.k === 'ref') return true;
  if (x.op !== 'concat' || x.a[1]?.v !== '') return false;
  const l = x.a[0];
  return cutExpr(r, l.op === 'coalesce' && l.a.length === 2 && l.a[1].v === '' ? l.a[0] : l);
}

function cut(r, c) {
  switch (r.k) {
    case 'project': {
      const i = r.items.find(i => i.col === c);
      return !!i && cutExpr(r.src, i.expr);
    }
    case 'select': case 'distinct': case 'window': return r.src.cols.includes(c) && cut(r.src, c);
    case 'aggregate': { const k = r.keys.find(k => k.col === c); return !!k && k.expr.k === 'ref' && cut(r.src, k.expr.col); }
    case 'join': case 'apply': return r.left.cols.includes(c) ? cut(r.left, c) : r.right.cols.includes(c) && cut(r.right, c);
    case 'union': { const i = r.cols.indexOf(c); return i >= 0 && r.srcs.some((s, j) => cut(s, r.picks[j][i])); }
    case 'shared': { const i = r.cols.indexOf(c); return i >= 0 && cut(r.def.rel, r.picks[i]); }
    default: return false;
  }
}
// Power BI's error sorting such a column's cut value (adv-fe-data-long-text-sort-3).
const PAGE = 'Memory error: While attempting to store a string, a string was found that was larger than the page size selected. The operation cannot be completed.';
function hasScan(r) {
  if (r.k === 'shared') return hasScan(r.def.rel);
  return r.k === 'scan' || [r.src, r.left, r.right, ...(r.srcs ?? [])].some(x => x && hasScan(x));
}
function stored(r, c) {
  switch (r.k) {
    case 'values': return false;
    case 'project': { const i = r.items.find(i => i.col === c); return !i || (i.expr.k === 'ref' && stored(r.src, i.expr.col)); }
    case 'select': case 'distinct': case 'window': return !r.src.cols.includes(c) || stored(r.src, c);
    case 'aggregate': { const k = r.keys.find(k => k.col === c); return !k || (k.expr.k === 'ref' && stored(r.src, k.expr.col)); }
    case 'join': case 'apply': return r.left.cols.includes(c) ? stored(r.left, c) : r.right.cols.includes(c) ? stored(r.right, c) : true;
    case 'union': { const i = r.cols.indexOf(c); return i < 0 || r.srcs.some((s, j) => stored(s, r.picks[j][i])); }
    case 'shared': { const i = r.cols.indexOf(c); return i < 0 || stored(r.def.rel, r.picks[i]); }
    default: return true;
  }
}
// Only scans carry model lineage after Substrait readback. Follow unchanged keys to their scan.
function storedColumn(r, c) {
  switch (r.k) {
    case 'scan': return r.cols.includes(c) ? c.lineage : null;
    case 'project': case 'aggregate': {
      const item = (r.k === 'project' ? r.items : r.keys).find(i => i.col === c);
      return item?.expr.k === 'ref' ? storedColumn(r.src, item.expr.col) : null;
    }
    case 'select': case 'distinct': case 'window': return storedColumn(r.src, c);
    case 'join': return storedColumn(r.left.cols.includes(c) ? r.left : r.right, c);
    case 'shared': { const i = r.cols.indexOf(c); return i >= 0 ? storedColumn(r.def.rel, r.picks[i]) : null; }
    default: return null;
  }
}
// The model columns whose values as stored column c of r holds (a union's: each branch's), or null.
function sourcesOf(r, c) {
  switch (r.k) {
    case 'scan': return r.cols.includes(c) && c.lineage ? [c.lineage] : null;
    case 'project': case 'aggregate': {
      const item = (r.k === 'project' ? r.items : r.keys).find(i => i.col === c);
      return item?.expr.k === 'ref' ? sourcesOf(r.src, item.expr.col) : null;
    }
    case 'select': case 'distinct': case 'window': return r.src.cols.includes(c) ? sourcesOf(r.src, c) : null;
    case 'join': case 'apply': return sourcesOf(r.left.cols.includes(c) ? r.left : r.right, c);
    case 'shared': { const i = r.cols.indexOf(c); return i >= 0 ? sourcesOf(r.def.rel, r.picks[i]) : null; }
    case 'union': {
      const i = r.cols.indexOf(c), all = i < 0 ? [null] : r.srcs.map((s, j) => sourcesOf(s, r.picks[j][i]));
      return all.every(Boolean) ? [...new Set(all.flat())] : null;
    }
    default: return null;
  }
}
// Whether r holds each combination of its columns once, c among them.
function inSet(r, c) {
  switch (r.k) {
    case 'distinct': return r.cols.includes(c);
    case 'aggregate': return r.keys.some(k => k.col === c);
    case 'select': return inSet(r.src, c);
    case 'project': { const i = r.items.find(i => i.col === c); return i?.expr.k === 'ref' && inSet(r.src, i.expr.col); }
    case 'shared': { const i = r.cols.indexOf(c); return i >= 0 && inSet(r.def.rel, r.picks[i]); }
    default: return false;
  }
}
// The texts a column of relation r can hold, where they are a few constants (a CASE's, a VALUES
// row's, a union's branches'): a Set, or null where not known.
function texts(r, c, n = { left: 64 }) {
  if (--n.left < 0) return null;
  switch (r.k) {
    case 'values': { const i = r.cols.indexOf(c); return i < 0 ? null : textsOf(r.rows.map(row => row[i]), null, n); }
    case 'project': { const i = r.items.find(i => i.col === c); return i ? textsOf([i.expr], r.src, n) : texts(r.src, c, n); }
    case 'select': case 'distinct': case 'window': return r.src.cols.includes(c) ? texts(r.src, c, n) : null;
    case 'aggregate': { const k = r.keys.find(k => k.col === c); return k ? textsOf([k.expr], r.src, n) : null; }
    case 'join': case 'apply': return r.left.cols.includes(c) ? texts(r.left, c, n) : r.right.cols.includes(c) ? texts(r.right, c, n) : null;
    case 'union': { const i = r.cols.indexOf(c); return i < 0 ? null : unionOf(r.srcs.map((s, j) => texts(s, r.picks[j][i], n))); }
    case 'shared': { const i = r.cols.indexOf(c); return i < 0 ? null : texts(r.def.rel, r.picks[i], n); }
    default: return null;
  }
}
function unionOf(sets) { if (sets.some(s => !s)) return null; const out = new Set(); for (const s of sets) for (const v of s) out.add(v); return out; }
function textsOf(xs, src, n) {
  return unionOf(xs.map(x => {
    if (!x || --n.left < 0) return null;
    if (x.k === 'lit') return x.v == null || typeof x.v === 'string' ? new Set([x.v ?? null]) : null;
    if (x.k === 'case') return textsOf([...x.w.map(w => w[1]), x.e ?? { k: 'lit', v: null }], src, n);
    if (x.k === 'ref') return src ? texts(src, x.col, n) : null;
    return null;
  }));
}
// Whether text of column c (of r) needs no folding to group as Power BI does: a model column's
// values as stored, or a few constants no two of which differ in the case of an ASCII letter alone.
// (unfoldedExpr: an expression's over the rows of src.)
function unfolded(r, c) { return stored(r, c) || distinctFolds(texts(r, c)); }
function unfoldedExpr(x, src) { return x.k === 'ref' ? unfolded(src, x.col) : distinctFolds(textsOf([x], src, { left: 64 })); }
function distinctFolds(s) {
  if (!s) return false;
  const f = new Set([...s].map(v => (v == null ? v : asciiUpper(v))));
  return f.size === s.size;
}
// Whether a scalar is no NaN: built of finite constants, model columns as stored, date
// differences and parts, by +, - and * (and / by a constant not 0). (No NaN guard on it.)
function finite(x) {
  if (!x) return false;
  if (x.k === 'lit') return x.v == null || typeof x.v !== 'number' || Number.isFinite(x.v);
  if (x.k === 'ref') return !!x.col?.lineage;
  if (x.k === 'case') return x.w.every(w => finite(w[1])) && (x.e == null || finite(x.e));
  if (x.k !== 'pop') return false;
  if (x.op === 'add' || x.op === 'sub' || x.op === 'mul' || x.op === 'neg' || x.op === 'coalesce') return x.a.every(finite);
  if (x.op === 'div') return finite(x.a[0]) && x.a[1]?.k === 'lit' && typeof x.a[1].v === 'number' && x.a[1].v !== 0;
  if (x.op === 'cast') return x.a[0].t !== 'double' && x.a[0].t !== 'string' ? true : finite(x.a[0]);
  if (x.op === 'call') return /^(date_diff_|extract_|length$)/.test(x.name);
  return false;
}
const isQuery = s => /\bSELECT\b/i.test(s ?? '');
// A partition's schemaName as the names it is a path of: a catalog's schema ("lh"."dbo", or lh.dbo
// from an Ossie source named in full) is two. Split at the dots outside "quotes", a quoted part
// unquoted ("" a quote); a schema with none is one name, as written.
function schemaPath(schema) {
  const parts = [];
  let cur = '', q = false, quoted = false;
  for (let i = 0; i < schema.length; i++) {
    const ch = schema[i];
    if (ch === '"') {
      if (q && schema[i + 1] === '"') { cur += '"'; i++; } else { q = !q; quoted = true; }
    } else if (ch === '.' && !q) { parts.push(cur); cur = ''; } else cur += ch;
  }
  parts.push(cur);
  // Not a path after all (an unclosed quote, an empty part): the schema as one name.
  return q || parts.some(p => p === '') || (!quoted && parts.length === 1) ? [schema] : parts;
}

export class PlanSql {
  constructor(model, dialect, options = {}) {
    this.model = model;
    // The dialect, with this statement's aliases for what it declares itself (bind).
    // (`sqlText`: text compared, grouped and sorted by the engine, with none of Power BI's rules.)
    this.d = Object.create(dialect, { alias: { value: p => this.alias(p) },
      ...(options.sqlText ? Object.fromEntries(['asciiUpper', 'asciiEq', 'foldText', 'textSortKey', 'textMinMax'].map(k => [k, { value: undefined }])) : {}) });
    this.options = options;
    this.oldDates = oldDatesOf(options);
    this.n = options.aliasStart ?? 0;   // aliases go on from here (compileStatement: one numbering for all)
    this.ctes = [];
    this.depth = 0;
    // The conditions of the CASE branches being written (an engine that computes every branch:
    // a DAX error fails the query only where a row takes its branch), in this relation's row.
    this.guards = [];
    // The text comparisons of joins written as they are, and folded (on).
    this.exactText = new Set();
    this.foldedKeys = new Set();
  }

  alias(p) { return `${p}${++this.n}`; }

  // Whether text columns a (of relation l) and b (of r) hold no two values equal only by ignoring
  // case, by what the caller knows of the relationships' keys (mixedCase): the two ends of one; or
  // two many sides of one column, one of them with all its keys there (a key equal to it is then
  // spelled as the one side's own).
  spelledAlike(l, a, r, b) {
    if (!this.d.binaryText || typeof this.options.mixedCase !== 'function') return false;
    if (!this.links) {
      const mixed = caseHint(this.options), orphans = orphanHint(this.options);
      this.links = [...this.model.tables.values()].flatMap(t => this.model.oneSides(t))
        .filter(({ rel, one, many }) => mixed(rel, one, many) === false)
        .map(({ rel, one, many }) => ({ one, many, whole: !!this.options.assumeIntegrity || orphans(rel, one, many) === false }));
    }
    if (!this.links.length) return false;
    const A = sourcesOf(l, a), B = A && sourcesOf(r, b);
    const alike = (x, y) => this.links.some(k => (k.many === x && k.one === y) || (k.many === y && k.one === x)
      || (k.many === x && this.links.some(j => j.many === y && j.one === k.one && (j.whole || k.whole))));
    return !!B && A.every(x => B.every(y => alike(x, y)));
  }
  ident(n) { return this.d.ident(n); }
  sortValue(v, t) {
    return t === 'string' && this.d.textSortKey ? this.d.textSortKey(v, this.model.culture) : v;
  }
  // An ORDER BY term as DAX orders: a blank first ascending, last descending.
  orderBy(v, desc) { return desc ? this.d.order(v, 'DESC', 'LAST') : this.d.order(v, 'ASC', 'FIRST'); }

  // A model table's stored rows (a calculated table or a calculation group is in the plan as the
  // rows it is made of, never a scan).
  source(table) {
    if (table.calc || table.calcGroup) throw new Error(`plan-sql: a scan of ${table.name}, a table the plan makes`);
    // The default: the partition's schema (a path, a name each) and entity, quoted as the dialect
    // quotes. The host's relation for the table, given that default to wrap or qualify ("shop".
    // before it), or (undefined, null) the default itself: it places only some.
    const s = table.source;
    const fallback = [...(s.schema ? schemaPath(s.schema) : []), s.entity].map(n => this.ident(n)).join('.');
    const own = this.options.tableSource?.(table, fallback);
    if (own != null) {
      if (typeof own !== 'string') throw new DaxError(`tableSource: the relation of ${table.name} is SQL text, or undefined for the default, not ${typeof own}`, { code: 'INPUT' });
      return own;
    }
    return fallback;
  }

  // A column's name: numbered in the query in the order its columns are first written, so that
  // a query's SQL is the same each time it is compiled (the plan's ids are the process's).
  cn(c) {
    this.names ??= new Map();
    let n = this.names.get(c.id);
    if (n == null) this.names.set(c.id, n = this.names.size + 1);
    return `_c${n}`;
  }

  // orderKeys: how many of the plan's order terms are the query's ORDER BY (the rest break ties).
  query({ plan: root, orderKeys = Infinity }) {
    this.defs = new Map();
    // The WITH's relations in order, each after those it reads: the definitions and (a dialect
    // whose parser nests subqueries only so deep: Polars) each relation a SELECT reads.
    this.ctes = [];
    this.recursive = false;
    // (Each definition's references to definitions, as written: this.reads.)
    for (const d of root.defs) {
      const e = { name: this.alias('v'), reads: [], rel: d.rel, once: d.fence };
      this.defs.set(d, e);
      this.reads = e.reads;
      e.sql = this.rel(d.rel);
      this.ctes.push(e);
    }
    const bodyReads = this.reads = [];
    const a = this.alias('q');
    const items = root.items.map(i => {
      let s = this.scalar(i.expr, EMPTY);
      if (i.by) s = i.by(s);
      else if (i.cast) s = this.d.cast(s, i.cast);
      return `${s} AS ${this.ident(i.name)}`;
    });
    const rows = this.rel(root.src);
    // A value ordered by twice (the query's ORDER BY, then every column for ties) once: the second
    // orders nothing, and T-SQL refuses it.
    const seen = new Set();
    const order = root.order.map((o, i) => {
      let x = this.scalar(o.expr, EMPTY);
      // A column read cut (it holds a value past LOAD_TEXT) the query sorts by: Power BI's error
      // where a cut value is sorted (not a column that only breaks ties: adv-fe-data-long-text-group-32764).
      if (this.options.semantics !== 'import' && i < orderKeys && o.expr.k === 'ref' && cut(root.src, o.expr.col)) {
        const len = this.scalar({ k: 'pop', op: 'call', name: 'length', a: [o.expr], t: 'int', nn: false }, EMPTY);
        x = `CASE WHEN ${len} >= ${LOAD_TEXT} THEN ${this.d.fn('error', [this.d.str(PAGE)], [])} ELSE ${x} END`;
      }
      return { x, v: this.sortValue(x, o.expr.t), desc: o.desc, text: o.expr.k === 'ref' && o.expr.t === 'string' && x === this.cn(o.expr.col) };
    })
      .filter(({ x }) => !seen.has(x) && seen.add(x));
    // A text's costly sort key, once for each text of the rows (a table's: a constant's are few):
    // the rows a definition, joined to its texts and their keys.
    let from = `(${rows}) AS ${a}`;
    const texts = this.d.keyTextsOnce && this.d.textSortKey && hasScan(root.src) ? order.filter(o => o.text) : [];
    if (texts.length) {
      this.ctes.push({ name: a, sql: rows, once: true });
      from = a;
      for (const o of texts) {
        const k = this.alias('k');
        from += ` LEFT JOIN (SELECT ${o.x} AS dax_u, ${o.v} AS dax_k FROM (SELECT DISTINCT ${o.x} FROM ${a})) AS ${k} ON ${k}.dax_u = ${a}.${o.x}`;
        o.v = `${k}.dax_k`;
      }
    }
    let sql = `SELECT ${items.join(', ') || '1 AS one'} FROM ${from}`;
    if (order.length) sql += ` ORDER BY ${order.map(o => this.orderBy(o.v, o.desc)).join(', ')}`;
    if (root.limit) sql = this.d.limitSql(sql, root.limit.n, root.limit.offset, root.order.length > 0);
    if (this.d.rewriteCtes && this.ctes.length && this.d.rewriteCtes(this.ctes, p => this.alias(p))) this.recursive = true;
    // The definitions, each evaluated once. The same as its CTEs and the SELECT that reads them
    // (parts), for an engine that cannot nest a WITH (compileStatement lifts them).
    const cteReads = new Map(), totalReads = new Map();
    for (const d of this.ctes) {
      for (const r of d.reads ?? []) {
        cteReads.set(r.name, (cteReads.get(r.name) ?? 0) + 1);
        totalReads.set(r.name, (totalReads.get(r.name) ?? 0) + 1);
      }
    }
    for (const r of bodyReads) totalReads.set(r.name, (totalReads.get(r.name) ?? 0) + 1);
    const scansLarge = rel => {
      if (!rel || typeof this.options.tableRows !== 'function') return false;
      const seen = new Set();
      let large = false;
      const walk = r => {
        if (large || !r || typeof r !== 'object' || seen.has(r)) return;
        seen.add(r);
        if (r.k === 'scan') {
          const n = this.options.tableRows(r.table);
          if (typeof n === 'number' && n >= 250_000) large = true;
          return;
        }
        if (r.k === 'shared') { walk(r.def.rel); return; }
        for (const k of [r.src, r.left, r.right, ...(r.srcs ?? [])]) walk(k);
      };
      walk(rel);
      return large;
    };
    const cteInfo = rel => {
      let hasJoin = false, hasAgg = false, expensiveLeaf = false;
      const seen = new Set();
      const walk = r => {
        if (!r || typeof r !== 'object' || seen.has(r)) return;
        seen.add(r);
        if (r.k === 'join') hasJoin = true;
        else if (r.k === 'aggregate' || r.k === 'window') {
          hasAgg = true;
          if (r.k === 'aggregate' && r.aggs.some(a => a.fn === 'count_distinct')) expensiveLeaf = true;
        } else if (r.k === 'distinct' && r.cols.length >= 2) expensiveLeaf = true;
        if (r.k === 'shared') { walk(r.def.rel); return; }
        for (const k of [r.src, r.left, r.right, ...(r.srcs ?? [])]) walk(k);
      };
      walk(rel);
      const compactAgg = rel?.k === 'aggregate' && !rel.sets && rel.keys.length <= 3 && hasJoin;
      return { hasJoin, heavy: hasJoin || hasAgg || expensiveLeaf, expensiveLeaf, compactAgg, scansLarge: scansLarge(rel) };
    };
    const mat = d => {
      if (!this.d.materialized) return '';
      if (d.once) return this.d.materialized;
      if (!this.d.materializeCte) return this.d.materialized;
      const info = cteInfo(d.rel);
      return this.d.materializeCte(d, {
        totalReads: totalReads.get(d.name) ?? 0,
        cteReads: cteReads.get(d.name) ?? 0,
        readsCte: (d.reads?.length ?? 0) > 0,
        scansLarge: info.scansLarge,
        expensiveLeaf: info.expensiveLeaf,
        heavy: info.heavy,
      }) ? this.d.materialized : '';
    };
    const ctes = this.ctes.map(d => `${d.name} AS ${mat(d)}(${d.sql})`);
    this.parts = { ctes: ctes.map(c => this.d.finish(c)), body: this.d.finish(sql) };
    // A dialect whose engine writes a definition where it is read, not once (Fabric), may write
    // some as statements before the query's (T-SQL: temporary tables).
    if (ctes.length && this.d.statements) {
      const out = this.d.statements(this.ctes.map(d => ({ name: d.name, sql: this.d.finish(d.sql), reads: (d.reads ?? []).map(x => x.name), temp: !!d.temp, ...cteInfo(d.rel) })), this.d.finish(sql), bodyReads.map(x => x.name));
      if (out) return out;
    }
    if (ctes.length) sql = `WITH ${this.recursive ? 'RECURSIVE ' : ''}${ctes.join(',\n')}\n${sql}`;
    return this.d.finish(sql);
  }

  // A relation: a SELECT of its columns.
  rel(r) {
    while (r.k === 'project' && r.items.length === r.src.cols.length && r.items.every(i => i.expr.k === 'ref' && i.expr.col === i.col)) r = r.src;
    const guards = this.guards;
    this.guards = [];
    try { return this.relOf(r); } finally { this.guards = guards; }
  }

  relOf(r) {
    const cn = c => this.cn(c);
    const from = (x, p = 's') => {
      while (x.k === 'project' && x.items.length === x.src.cols.length && x.items.every(i => i.expr.k === 'ref' && i.expr.col === i.col)) x = x.src;
      const a = this.alias(p);
      // A relation that reads an outer row (in a correlated subquery) stays where it is: a CTE
      // sees no outer row. Leaf relations (scan, values, shared) add no nesting depth, so they
      // stay inline. With flatSql, hoist to a CTE only past nesting depth 6 to keep parser depth
      // bounded without wrapping simple queries in single-use CTEs.
      const limit = typeof this.d.flatSql === 'number' ? this.d.flatSql : 6;
      if (!this.d.flatSql || this.depth < limit || x.k === 'scan' || x.k === 'values' || x.k === 'shared' || free(x).size) {
        this.depth++;
        try { return `(${this.rel(x)}) AS ${a}`; } finally { this.depth--; }
      }
      const prev = this.depth;
      this.depth = 0;
      let sql;
      try { sql = this.rel(x); } finally { this.depth = prev; }
      const e = { name: this.alias('w'), sql };
      this.ctes.push(e);
      return `${e.name} AS ${a}`;
    };
    // What a SELECT reads x from: a join's FROM, a filter's WHERE, in the SELECT itself (not a
    // SELECT * around them).
    const body = x => {
      if (x.k === 'join') {
        // (A side whose columns a filter above compares by their sort key: those keys a column of
        // its own rows, computed before the join.)
        // The join's condition written first: a comparison in it lifts its keys into the sides too
        // (a filter pushed into a nested join's ON), which the sides then compute. A side's own
        // rows are written with no lifting: their expressions are not the join's.
        const cond = x.kind === 'cross' ? null : this.on(x);
        const side = (y, p) => {
          const lift = this.sideLift?.get(y);
          if (!lift) return from(y, p);
          const saved = this.sideLift;
          this.sideLift = null;
          try {
            return lift.out.length ? `(SELECT *, ${lift.out.join(', ')} FROM ${from(y, 's')}) AS ${this.alias(p)}` : from(y, p);
          } finally { this.sideLift = saved; }
        };
        // SQL joins are left-associative: chain a left-nested join directly instead of wrapping it
        // in a single-use SELECT * FROM wN CTE (avoids hundreds of wrapper CTEs on multi-measure plans).
        const lb = x.left.k === 'join' && !this.sideLift?.has(x.left) ? body(x.left) : null;
        const l = lb && !lb.where.length ? lb.from : side(x.left, 'l'), rt = side(x.right, 'r');
        // An engine that takes no subquery in a join's ON (dialect subqueryInOn false): an inner
        // join's condition, the same rows in a WHERE over both sides.
        if (cond !== null && x.kind !== 'left' && this.d.subqueryInOn === false && /\bSELECT\b/.test(cond)) return { from: `${l} CROSS JOIN ${rt}`, where: [cond] };
        return { from: cond === null ? `${l} CROSS JOIN ${rt}` : `${l} ${x.kind === 'left' ? 'LEFT JOIN' : 'JOIN'} ${rt} ON ${cond}`, where: [] };
      }
      if (x.k === 'select') {
        // A filter of a join: its text sort keys of one side's columns lifted into that side
        // (DuckDB filters the joined rows, the key computed at each: fuzz-0067 at SF1, item's
        // category against "Home" keyed for 2 million sales rows).
        if (x.src.k === 'join' && this.d.textSortKey) {
          const leaves = new Map(), alias = p => this.alias(p);
          // (Into a left join's right side too, read as COALESCE(lifted, key): of a row that side
          // lacks the key is its blank's (COALESCE(x, '')), not NULL, so it is computed on the
          // joined row then, and only then: fuzz2-0138 at SF1, promotion's name keyed for each
          // catalog sale.)
          const walk = (y, nullable = false) => { if (y.k === 'join') { walk(y.left, nullable); walk(y.right, nullable || y.kind === 'left'); } else leaves.set(y, { local: new Set(y.cols), out: [], seen: new Map(), lift(k) { if (!this.seen.has(k)) { const c = alias('x'); this.out.push(`${k} AS ${c}`); this.seen.set(k, c); } return nullable ? `COALESCE(${this.seen.get(k)}, ${k})` : this.seen.get(k); } }); };
          walk(x.src);
          const saved = this.sideLift;
          this.sideLift = leaves;
          try {
            const w = this.where(x), b = body(x.src);
            return { from: b.from, where: [...b.where, w], lifted: b.lifted || [...leaves.values()].some(v => v.out.length) };
          } finally { this.sideLift = saved; }
        }
        const b = body(x.src);
        return { from: b.from, where: [...b.where, this.where(x)], lifted: b.lifted };
      }
      return { from: from(x), where: [] };
    };
    const read = x => { const b = body(x); return `${b.from}${b.where.length ? ` WHERE ${b.where.join(' AND ')}` : ''}`; };
    // A union's branches; o: each row numbered as the union has it, in a column of that name (a
    // branch's rows numbered in it, after the branches before: an engine reads a UNION ALL's
    // branches in any order, Polars the last first).
    const unionSql = (r, o) => {
      // A column of text in one branch and numbers or dates in another, where the engine makes
      // it the other's type (unionText: T-SQL takes 'a' as an INT): each value as text.
      const mixed = r.cols.map((_, i) => !!this.d.unionText && r.picks.some(p => p[i].t === 'string') && r.picks.some(p => p[i].t !== 'string' && p[i].t !== 'blank'));
      const rn = this.d.rowNumber ? this.d.rowNumber() : 'row_number() OVER ()';
      return r.srcs.map((s, k) => `SELECT ${r.picks[k].map((c, i) => `${c.t === 'blank' && r.cols[i].t !== 'blank' ? this.d.nullOf(r.cols[i].t) : mixed[i] && c.t !== 'string' ? this.d.text(cn(c), c.t) : cn(c)} AS ${cn(r.cols[i])}`).join(', ')}${o ? `, (${k} * 1000000000000 + ${rn}) AS ${o}` : ''} FROM ${from(s, 'u')}`).join(' UNION ALL ');
    };
    switch (r.k) {
      case 'scan': {
        // A date column Direct Lake does not load (a date before its first day): Power BI's error.
        if (this.oldDates && r.cols.some(c => this.oldDates(c.lineage))) throw new DaxError(OLD_DATE, { code: 'ERROR' });
        const a = this.alias('t');
        return `SELECT ${r.cols.map(c => `${a}.${this.ident(c.lineage.source)} AS ${cn(c)}`).join(', ')} FROM ${this.source(r.table)} AS ${a}`;
      }
      case 'values': {
        if (!r.rows.length) return `SELECT ${r.cols.map(c => `${this.d.nullOf(c.t)} AS ${cn(c)}`).join(', ')} WHERE ${this.d.never}`;
        // (Text in one row and a number in another, where the engine makes them one type: each as
        // text, as in a union.)
        const mixed = r.cols.map((_, i) => !!this.d.unionText && r.rows.some(row => row[i].t === 'string') && r.rows.some(row => row[i].t !== 'string' && row[i].t !== 'blank' && row[i].v != null));
        const cell = (v, i) => (mixed[i] && v.t !== 'string' && v.v != null ? this.d.text(this.val(v, r.cols[i]), v.t) : this.val(v, r.cols[i]));
        // Many rows, where the engine has a VALUES list (valuesList: DuckDB): one, not a UNION ALL of
        // a SELECT each (INFO.FUNCTIONS' 459 rows under a filter: 300 ms to 14 ms).
        if (this.d.valuesList && r.rows.length >= 32 && r.cols.length) {
          return `SELECT * FROM (VALUES ${r.rows.map(row => `(${row.map(cell).join(', ')})`).join(', ')}) AS ${this.alias('v')}(${r.cols.map(cn).join(', ')})`;
        }
        return r.rows.map(row => `SELECT ${row.map((v, i) => `${cell(v, i)} AS ${cn(r.cols[i])}`).join(', ')}`).join(' UNION ALL ');
      }
      case 'select': {
        // (Its columns named where a side has lifted ones: the relation's alone.)
        const b = body(r);
        return `SELECT ${b.lifted ? r.cols.map(cn).join(', ') : '*'} FROM ${b.from}${b.where.length ? ` WHERE ${b.where.join(' AND ')}` : ''}`;
      }
      case 'project': {
        if (this.d.liftCalls && !free(r).size) {
          const calls = [];
          const find = x => {
            if (!x || typeof x !== 'object') return;
            if (x.k === 'pop' && (x.op === 'call' || x.op === 'defined') && this.d.liftCalls.has(x.name)) { calls.push(x); return; }
            if (x.k === 'case') { x.w.forEach(([c, v]) => { find(c); find(v); }); find(x.e); return; }
            if (Array.isArray(x.a)) x.a.forEach(find);
          };
          r.items.forEach(i => find(i.expr));
          if (calls.length) {
            const rid = this.alias('_rid'), sName = this.alias('w'), sAlias = this.alias('s');
            const rn = r.src.cols.length
              ? `ROW_NUMBER() OVER (${this.d.windowOrder(r.src.cols.map(c => this.d.order(cn(c), 'ASC', 'FIRST')))})`
              : (this.d.rowNumber ? this.d.rowNumber() : 'ROW_NUMBER() OVER ()');
            this.ctes.push({ name: sName, sql: `SELECT *, ${rn} AS ${rid} FROM ${read(r.src)}` });
            const prev = this.liftedCalls;
            this.liftedCalls = new Map(prev);
            const joins = [], grouped = [];
            try {
              for (const call of calls) {
                const rawArgs = call.op === 'defined' ? call.a.slice(0, call.argc ?? call.a.length - 1) : call.a;
                const argsSql = rawArgs.map(a => this.scalar(a, EMPTY));
                const exprSql = this.d.liftExpr?.(call.name, argsSql, rawArgs);
                if (exprSql != null) {
                  const cap = call.name === 'parse_number' ? 4 : 2;
                  let bucket = grouped.at(-1);
                  if (!bucket || bucket.cap !== cap || bucket.items.length >= cap) {
                    bucket = { name: this.alias('fn'), alias: this.alias('x'), cap, items: [] };
                    grouped.push(bucket);
                  }
                  const col = `_v${bucket.items.length}`;
                  bucket.items.push(`${exprSql} AS ${col}`);
                  this.liftedCalls.set(call, `${bucket.alias}.${col}`);
                  continue;
                }
                const { cte, col, recursive } = this.d.liftCall(call.name, argsSql, sName, rid, p => this.alias(p), e => this.ctes.push(e), rawArgs);
                if (recursive) this.recursive = true;
                const jAlias = this.alias('x');
                joins.push(` LEFT JOIN ${cte} AS ${jAlias} ON ${sAlias}.${rid} = ${jAlias}.${rid}`);
                this.liftedCalls.set(call, `${jAlias}.${col}`);
              }
              for (const b of grouped.reverse()) {
                this.ctes.push({ name: b.name, sql: `SELECT ${rid}, ${b.items.join(', ')} FROM ${sName}`, temp: true });
                joins.unshift(` LEFT JOIN ${b.name} AS ${b.alias} ON ${sAlias}.${rid} = ${b.alias}.${rid}`);
              }
              const items = r.items.map(i => `${this.val(i.expr, i.col)} AS ${cn(i.col)}`);
              return `SELECT ${items.length ? items.join(', ') : `1 AS ${this.alias('_e')}`} FROM ${sName} AS ${sAlias}${joins.join('')}`;
            } finally { this.liftedCalls = prev; }
          }
        }
        const items = r.items.map(i => `${this.val(i.expr, i.col)} AS ${cn(i.col)}`);
        return `SELECT ${items.length ? items.join(', ') : `1 AS ${this.alias('_e')}`} FROM ${read(r.src)}`;
      }
      case 'distinct': {
        // Text a query makes, where the dialect folds it (foldText): one row for its spellings of
        // one value (DISTINCT ON its folded text), the first kept, as Power BI keeps it.
        const fold = this.d.foldText && r.cols.some(c => c.t === 'string' && !unfolded(r.src, c));
        if (fold) {
          // (The rows numbered as they come: the first of a group the first of the input.)
          const items = r.src.k === 'project' && r.src.items.length ? r.src.items : null, o = this.alias('_o');
          const rn = this.d.rowNumber ? this.d.rowNumber() : 'row_number() OVER ()';
          const inner = items ? `SELECT ${items.map(i => `${this.val(i.expr, i.col)} AS ${cn(i.col)}`).join(', ')}, ${rn} AS ${o} FROM ${read(r.src.src)}`
            : r.src.k === 'union' ? unionSql(r.src, o) : `SELECT *, ${rn} AS ${o} FROM ${read(r.src)}`;
          const on = r.cols.map(c => (c.t === 'string' && !unfolded(r.src, c) ? this.d.foldText(cn(c)) : cn(c)));
          if (this.d.distinctOn) return this.d.distinctOn(on, r.cols.map(cn), inner, o);
          // Else each group's first row by its number.
          const k = this.alias('_k'), s = this.alias('s');
          return `SELECT ${r.cols.map(cn).join(', ')} FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY ${on.join(', ')} ORDER BY ${o}) AS ${k} FROM (${inner}) AS ${s}) AS ${this.alias('s')} WHERE ${k} = 1`;
        }
        // Over a projection: SELECT DISTINCT of its values.
        if (r.src.k === 'project' && r.src.items.length) return `SELECT DISTINCT ${r.src.items.map(i => `${this.val(i.expr, i.col)} AS ${cn(i.col)}`).join(', ')} FROM ${read(r.src.src)}`;
        // Over a table: of its columns.
        if (r.src.k === 'scan') return this.rel(r.src).replace('SELECT', 'SELECT DISTINCT');
        return `SELECT DISTINCT * FROM ${read(r.src)}`;
      }
      case 'aggregate': {
        // Aggregates ordered more than one way (CONCATENATEX's), where the engine takes one order
        // in a SELECT (oneAggOrder: T-SQL's STRING_AGG): each order's aggregates a grouping of
        // its own, joined on the keys.
        if (this.d.oneAggOrder) {
          const sig = a => (a.extra?.order?.length ? a.extra.order.map(o => `${this.scalar(o.expr, EMPTY)} ${o.desc ? 1 : 0}`).join(',') : null);
          const by = new Map();
          r.aggs.forEach(a => { const k = sig(a); if (k != null && !by.has(k)) by.set(k, []); });
          if (by.size > 1) {
            const firstKey = by.keys().next().value;
            r.aggs.forEach(a => by.get(sig(a) ?? firstKey).push(a));
            const parts = [...by.values()].map(aggs => ({ sql: this.rel({ ...r, aggs }), a: this.alias('p') }));
            const [p0] = parts, kc = r.keys.map(k => cn(k.col));
            const sel = [...kc.map(c => `${p0.a}.${c} AS ${c}`), ...parts.flatMap(p => [...by.values()][parts.indexOf(p)].map(x => `${p.a}.${cn(x.col)} AS ${cn(x.col)}`))];
            const joins = parts.slice(1).map(p => (kc.length ? ` JOIN (${p.sql}) AS ${p.a} ON ${kc.map((c, i) => this.d.isNotDistinct(`${p0.a}.${c}`, `${p.a}.${c}`, r.keys[i].expr?.t)).join(' AND ')}` : ` CROSS JOIN (${p.sql}) AS ${p.a}`)).join('');
            return `SELECT ${sel.join(', ')} FROM (${p0.sql}) AS ${p0.a}${joins}`;
          }
        }
        const keys = r.keys.map(k => this.scalar(k.expr, EMPTY));
        // A key of text a query makes, where the dialect folds it: grouped by its folded text, its
        // first spelling the group's (as DISTINCT's).
        const folded = r.keys.map(k => !!this.d.foldText && k.expr.t === 'string' && !unfoldedExpr(k.expr, r.src));
        // An argument that holds a subquery (a value bound once, FIXED's on T-SQL), where the
        // engine's aggregates take none: a column of the rows below, which the aggregate reads.
        const keyBelow = [], below = [];
        // (A text's sort key of a single join leaf's columns lifted directly into that leaf — e.g.
        // computing icu_sort_key once per 18K item row instead of 2.8M joined store_sales rows in
        // TPC-DS fuzz-0003. Multi-leaf or non-join keys still lift into keyBelow.)
        const local = new Set(r.src.cols), saved = this.keyLift, savedSide = this.sideLift, alias = p => this.alias(p);
        let aggLeaves = null;
        if (this.d.textSortKey && r.src.k === 'join') {
          aggLeaves = new Map();
          const walkLeaf = (y, nullable = false) => {
            if (y.k === 'join') { walkLeaf(y.left, nullable); walkLeaf(y.right, nullable || y.kind === 'left'); }
            else aggLeaves.set(y, { local: new Set(y.cols), out: [], seen: new Map(), lift(k) { if (!this.seen.has(k)) { const c = alias('x'); this.out.push(`${k} AS ${c}`); this.seen.set(k, c); } return nullable ? `COALESCE(${this.seen.get(k)}, ${k})` : this.seen.get(k); } });
          };
          walkLeaf(r.src);
          this.sideLift = aggLeaves;
        }
        this.keyLift = this.d.textSortKey ? { local, seen: new Map(), lift(k) { if (!this.seen.has(k)) { const c = alias('x'); keyBelow.push(`${k} AS ${c}`); this.seen.set(k, c); } return this.seen.get(k); } } : null;
        const aggs = this.d.printAgg ? r.aggs.map(a => this.d.printAgg(a)) : r.aggs;
        let args, src;
        try {
          args = aggs.map(a => {
            const x = a.arg ? this.scalar(a.arg, EMPTY, false, a.extra?.t === 'decimal' ? a.fn : null) : null;
            // An argument the dialect reads more than once (DuckDB's sum of doubles, tested for -0s),
            // not a column: a column below, its expression written and planned once
            // (patterns adv-ty-yearfrac-sum-bases).
            if (x != null && a.arg.k !== 'ref' && this.d.argReadTwice?.(a.fn, { ...a.extra, t: a.extra?.t ?? a.col?.t, argT: a.arg?.t })) { const c = this.alias('x'); below.push(`${x} AS ${c}`); return c; }
            if (x == null || this.d.subqueryInAggregate || !/\(SELECT\b/i.test(x)) return x;
            const c = this.alias('x');
            below.push(`${x} AS ${c}`);
            return c;
          });
          this.keyLift = saved;
          src = read(r.src);
        } finally {
          this.keyLift = saved;
          this.sideLift = savedSide;
        }
        // A key that holds a subquery, where the engine groups by none (T-SQL): a column below too.
        for (let i = 0; i < keys.length; i++) if (!this.d.subqueryInAggregate && /\(SELECT\b/i.test(keys[i])) { const c = this.alias('x'); below.push(`${keys[i]} AS ${c}`); keys[i] = c; }
        const o = folded.some(Boolean) ? this.alias('_o') : null;
        if (o) below.push(`${this.d.rowNumber ? this.d.rowNumber() : 'row_number() OVER ()'} AS ${o}`);
        const lift = x => { const c = this.alias('x'); below.push(`${x} AS ${c}`); return c; };
        const sel = [...keys.map((k, i) => `${folded[i] ? this.d.firstOf(k, o) : k} AS ${cn(r.keys[i].col)}`), ...aggs.map((a, i) => `${this.aggSql(a, args[i], lift)} AS ${cn(a.col)}`)];
        if (keyBelow.length) src = `(SELECT *, ${keyBelow.join(', ')} FROM ${src}) AS ${this.alias('s')}`;
        if (below.length) src = `(SELECT *, ${below.join(', ')} FROM ${src}) AS ${this.alias('s')}`;
        const by = keys.map((k, i) => (folded[i] ? this.d.foldText(k) : k));
        if (r.sets) {
          // A rolled-up key is blank, not the first spelling in the subtotal.
          for (let i = 0; i < keys.length; i++) if (folded[i] && r.sets.some(s => !s.includes(i)))
            sel[i] = `CASE WHEN GROUPING(${by[i]}) = 0 THEN ${this.d.firstOf(keys[i], o)} END AS ${cn(r.keys[i].col)}`;
          const gs = r.sets.map(s => `(${s.map(i => by[i]).join(', ')})`).join(', ');
          const setExpr = `CASE ${r.sets.slice(0, -1).map((s, idx) => `WHEN ${by.map((b, i) => `GROUPING(${b}) = ${s.includes(i) ? 0 : 1}`).join(' AND ')} THEN ${idx}`).join(' ')} ELSE ${r.sets.length - 1} END`;
          sel.push(`${setExpr} AS ${cn(r.setCol)}`);
          return `SELECT ${sel.join(', ')} FROM ${src} GROUP BY GROUPING SETS (${gs})`;
        }
        return `SELECT ${sel.join(', ')} FROM ${src}${keys.length ? ` GROUP BY ${by.join(', ')}` : ''}`;
      }
      case 'join': return `SELECT * FROM ${read(r)}`;
      case 'apply': {
        // A value for each row of the left (one column of a grouping of no key: one row): a scalar
        // subquery reading the left's row, as the compiled SQL has it (an engine unnests one in a
        // value apart from a lateral join's: DuckDB's of a LASTNONBLANK took 522 million rows as a
        // lateral join, a million so). A table for each row: a lateral join.
        const one = x => (x.k === 'aggregate' && !x.keys.length) || (x.k === 'project' && one(x.src));
        // (A text's sort key of the left's columns compared in the right: a column of the left,
        // each left row's computed once, not at each row of the right.)
        const lifted = [], saved = this.outerLift, alias = p => this.alias(p);
        this.outerLift = this.d.textSortKey ? { local: new Set(r.left.cols), seen: new Map(), lift(k) { if (!this.seen.has(k)) { const c = alias('x'); lifted.push(`${k} AS ${c}`); this.seen.set(k, c); } return this.seen.get(k); } } : null;
        let right;
        try { right = this.rel(r.right); } finally { this.outerLift = saved; }
        const left = lifted.length ? `(SELECT *, ${lifted.join(', ')} FROM ${from(r.left, 's')}) AS ${this.alias('l')}` : from(r.left, 'l');
        // (The left's columns named where it has lifted ones: the relation's columns alone.)
        const lcols = lifted.length ? r.left.cols.map(cn).join(', ') : '*';
        if (one(r.right) && r.right.cols.length === 1) return `SELECT ${lcols}, (${right}) AS ${cn(r.right.cols[0])} FROM ${left}`;
        return `SELECT ${lifted.length ? r.cols.map(cn).join(', ') : '*'} FROM ${left}${this.d.lateral(right, this.alias('a'), r.outer)}`;
      }
      case 'union': return unionSql(r);
      case 'window': {
        // A key the engine will not order a window by (DuckDB: one that may raise, error() being
        // volatile to it): a column of the rows below, the window ordered by that column.
        const below = [], key = sql => {
          if (!this.d.windowKeyBelow?.(sql)) return sql;
          const c = this.alias('w');
          below.push(`${sql} AS ${c}`);
          return c;
        };
        const rowBoundSql = (n, isStart) => (n == null ? (isStart ? 'UNBOUNDED PRECEDING' : 'UNBOUNDED FOLLOWING') : n === 0 ? 'CURRENT ROW' : n < 0 ? `${-n} PRECEDING` : `${n} FOLLOWING`);
        const part = r.part.length ? `PARTITION BY ${r.part.map(p => key(this.scalar(p, EMPTY))).join(', ')}` : '';
        const fns = r.fns.map(f => {
          const orderSql = (f.fn === 'sum' || f.fn === 'count') && !f.order.length ? '' : this.d.windowOrder(f.order.map(o => this.term(o, key(this.scalar(o.expr, EMPTY)))));
          const overNoFrame = [part, orderSql].filter(Boolean).join(' ');
          if (f.fn === 'sum' && f.frame?.type === 'rows' && this.d.windowSum) {
            const custom = this.d.windowSum(this.scalar(f.a[0], EMPTY), f.a[0]?.t, overNoFrame, f.frame, rowBoundSql);
            if (custom != null) return `${custom} AS ${cn(f.col)}`;
          }
          const call = f.fn === 'sum' ? `SUM(${this.scalar(f.a[0], EMPTY)})` : { row_number: 'ROW_NUMBER()', rank: 'RANK()', dense_rank: 'DENSE_RANK()', count: 'COUNT(*)' }[f.fn];
          const frameSql = f.frame?.type === 'rows' ? `ROWS BETWEEN ${rowBoundSql(f.frame.start, true)} AND ${rowBoundSql(f.frame.end, false)}` : '';
          const over = [overNoFrame, frameSql].filter(Boolean).join(' ');
          const sql = `${call} OVER (${over})`;
          return `${f.fn === 'sum' && this.d.result ? this.d.result(sql, 'sum', f.col.t) : sql} AS ${cn(f.col)}`;
        });
        if (!below.length) return `SELECT *, ${fns.join(', ')} FROM ${read(r.src)}`;
        return `SELECT ${r.src.cols.map(cn).join(', ')}, ${fns.join(', ')} FROM (SELECT *, ${below.join(', ')} FROM ${read(r.src)}) AS ${this.alias('s')}`;
      }
      case 'series': {
        const g = this.alias('g');
        // An engine with no LATERAL (Polars): each bound a scalar subquery over the one row of src.
        if (r.src && this.d.seriesBoundsAsSubqueries) {
          // (A bound that reads no column of the row, a constant, is written as it is.)
          const row = from(r.src), b = x => (refsOf(x).size ? `(SELECT ${this.scalar(x, EMPTY)} FROM ${row})` : this.scalar(x, EMPTY));
          return `SELECT ${g}.v AS ${cn(r.cols[0])} FROM ${this.d.series(b(r.start), b(r.end), b(r.step), r.t)} AS ${g}`;
        }
        const rows = this.d.series(this.scalar(r.start, EMPTY), this.scalar(r.end, EMPTY), this.scalar(r.step, EMPTY), r.t);
        if (!r.src) return `SELECT ${g}.v AS ${cn(r.cols[0])} FROM ${rows} AS ${g}`;
        // Bounds read off the one row of src: the series for that row.
        return `SELECT ${g}.v AS ${cn(r.cols[0])} FROM ${from(r.src)}${this.d.lateral(`SELECT * FROM ${rows} AS ${this.alias('g')}`, g, false)}`;
      }
      case 'shared': {
        const d = this.defs.get(r.def);
        this.reads?.push(d);
        return `SELECT ${r.picks.map((c, i) => `${cn(c)} AS ${cn(r.cols[i])}`).join(', ')} FROM ${d.name}`;
      }
    }
    throw new Error(`plan-sql: relation ${r.k}`);
  }

  // An order term of a window.
  term(o, x = this.scalar(o.expr, EMPTY)) {
    const v = this.sortValue(x, o.expr.t);
    if (o.mode === 'term') return orderTerm(this.d, v, o);
    if (o.mode === 'plain') return this.d.order(v, 'ASC', 'FIRST');
    return this.orderBy(v, o.desc);
  }

  // (lift: an order term that holds a subquery as a column of the rows below, where the engine's
  // aggregates take none, T-SQL's STRING_AGG ... WITHIN GROUP.)
  aggSql({ fn, arg, extra }, x = arg ? this.scalar(arg, EMPTY) : null, lift = null) {
    // A value of a table of one row (a scalar subquery's): an error over more.
    if (fn === 'single') return `CASE WHEN COUNT(*) > 1 THEN ${this.d.fn('error', [this.d.str(MANY)], [])} ELSE MIN(${x}) END`;
    // The one value of its rows, or none.
    if (fn === 'onlyone') return `CASE WHEN COUNT(*) = 1 THEN MIN(${x}) END`;
    // The standard aggregates, under the names the dialect knows them by.
    if (fn === 'count_star') return 'COUNT(*)';
    if (fn === 'count_values') return this.d.agg('count0', x, {});
    if (fn === 'count_distinct') {
      // Import's trimmed text is grouped by its folded spelling, as in DISTINCT.
      if (this.options.semantics === 'import' && arg.t === 'string' && this.d.foldText) x = this.d.foldText(x);
      return this.d.agg('dcount0', x, {});
    }
    if (fn === 'string_agg') fn = 'concat';
    const e = { t: extra.t, argT: arg?.t, ...(extra.exact ? { exact: true } : {}), ...(extra.keep ? { keep: true } : {}), ...(extra.decimal ? { decimal: true } : {}) };
    if (extra.delim) e.delim = this.scalar(extra.delim, EMPTY);
    if (extra.order) {
      // (A value ordered by twice once, as in a query's ORDER BY.)
      const seen = new Set();
      e.order = extra.order.map(o => {
        let x = this.scalar(o.expr, EMPTY);
        if (lift && !this.d.subqueryInAggregate && /\(SELECT\b/i.test(x)) x = lift(x);
        return { x, v: this.sortValue(x, o.expr.t), desc: o.desc };
      })
        .filter(({ x }) => !seen.has(x) && seen.add(x)).map(o => this.orderBy(o.v, o.desc));
    }
    // Text's MIN and MAX in its order: the dialect's own (textMinMax: DuckDB's the value at the
    // least or greatest sort key; keyOf the key of any value), or of the value sorted so (T-SQL).
    if ((fn === 'min' || fn === 'max') && arg?.t === 'string' && this.d.textSortKey) {
      if (this.d.textMinMax) {
        if (lift && !/^_c\d+$/.test(x)) x = lift(x);
        return this.d.textMinMax(fn, x, this.sortValue(x, 'string'), e, v => this.sortValue(v, 'string'));
      }
      return this.d.agg(fn, this.sortValue(x, 'string'), e);
    }
    if (extra.k) e.k = this.scalar(extra.k, EMPTY);
    return this.d.agg(fn, fn === 'concat' ? this.d.text(x, extra.text) : x, e);
  }

  // A value as a column of type col.t: a blank typed as its column (a UNION reads it).
  val(v, col) { return v.k === 'lit' && v.v === null ? this.d.nullOf(col.t) : this.scalar(v, EMPTY); }

  // A filter's condition, over the rows it reads (row: what a membership in it compares).
  where(r) {
    const { row } = this;
    this.row = r.src;
    try { return this.scalar(r.pred, EMPTY, true); } finally { this.row = row; }
  }

  // A join's condition. Text of two columns in it, where the dialect folds it:
  //   - a model column's values as stored joined to a set of the same column's (a distinct's or a
  //     grouping's, where 'Paris' and 'paris' are two): as they are, or a row meets both and counts twice;
  //   - a group's key read back (key) that a query made: folded, as each side may keep its own spelling;
  //   - a relationship's keys the caller knows are spelled alike: as they are (spelledAlike).
  on(r) {
    if (r.on && this.d.foldText) {
      const side = c => (r.left.cols.includes(c) ? r.left : r.right);
      const visit = x => {
        if (x?.k !== 'pop') return;
        if (x.op === 'and') { x.a.forEach(visit); return; }
        if (x.op !== 'eq' && x.op !== 'key' || x.a[0].t !== 'string' || !x.a.every(v => v.k === 'ref')) return;
        const cols = x.a.map(v => v.col), rels = cols.map(side);
        if (rels[0] === rels[1]) return;
        if (x.op === 'eq' && this.spelledAlike(rels[0], cols[0], rels[1], cols[1])) this.exactText.add(x);
        else if (x.op === 'eq' && cols.some((c, i) => inSet(rels[i], c))) {
          const source = storedColumn(rels[0], cols[0]);
          if (source && source === storedColumn(rels[1], cols[1])) this.exactText.add(x);
        }
        else if (x.op === 'key' && !cols.every((c, i) => unfolded(rels[i], c))) this.foldedKeys.add(x);
      };
      visit(r.on);
    }
    return this.scalar(r.on, EMPTY, true);
  }

  // --- the plan's own scalars ----------------------------------------------------------------

  scalar(x, scope = EMPTY, pred = false, aggregate = null) {
    // A function defined as standard ones: the dialect's own of that name, else its body.
    if (x.k === 'pop' && x.op === 'defined') {
      if (!this.d.nativeFns?.has(x.name)) return this.scalar(x.a[x.argc], scope, pred);
      const args = x.a.slice(0, x.argc);
      const s = this.d.fn(x.name, args.map(v => this.scalar(v, scope)), args);
      // A condition, where a condition is no value: a value where one is asked for; a function the
      // dialect writes as a value (valueFns: T-SQL's EXACT), a condition where one is asked for.
      if (x.t !== 'bool' || this.d.boolValues) return s;
      if (this.d.valueFns?.has(x.name)) return pred ? this.d.cond(s) : s;
      return pred ? s : this.d.value(s);
    }
    if (this.liftedCalls?.has(x)) return this.liftedCalls.get(x);
    if (x.k === 'pop') {
      // The conditions of AND, OR and NOT as conditions; the others' arguments as values.
      const logic = x.op === 'and' || x.op === 'or' || x.op === 'not';
      // Arithmetic's operands as the dialect reads them of the result's type (operand: an engine
      // that keeps a decimal times a double a decimal, Polars, casts it).
      const arith = x.op === 'add' || x.op === 'sub' || x.op === 'mul' || x.op === 'div';
      // A blank of no type in arithmetic (BLANK() + 1) as a blank of the result's type: an
      // untyped NULL is text on T-SQL, which no arithmetic takes.
      const typed = x.op === 'neg' ? (isNum(x.t) ? x.t : 'double') : (arith || x.op === 'coalesce') && isNum(x.t) ? x.t : null;
      const cmpMix = !arith && x.a.some(v => v.t === 'double') && x.a.some(v => v.t === 'decimal');
      const A = x.a.map(v => (typed && v.k === 'lit' && v.v == null && !isNum(v.t) ? this.d.literal(null, typed) : this.scalar(v, scope, logic))).map((s, i) => ((arith || cmpMix) && this.d.operand ? this.d.operand(s, x.a[i].t, cmpMix ? 'double' : x.t, x.op, x.a[1 - i]?.t) : s));
      // A blank member's projected NULL can have an inferred integer SQL type even for a text key.
      // (T-SQL: equalities folded so, its database's collation aside; its order is the collation's.)
      if (((this.d.asciiUpper && equalities.has(x.op)) || (this.d.textSortKey && textComparisons.has(x.op) && !equalities.has(x.op))) && x.a[0]?.t === 'string'
        // (IS NOT DISTINCT FROM of two columns: a group's key read back, grouped as it is; collated it
        // keeps DuckDB from decorrelating, 2x slower)
        && !(x.op === 'key' && x.a.every(v => v.k === 'ref') && !this.foldedKeys.has(x)) && !this.exactText.has(x)) {
        const plain = x.a[0].k === 'lit' || x.a[0].k === 'ref' && x.a.every(v => v.k === 'ref');
        // Equal as Power BI has text equal: whatever the case of a letter of ASCII, but é is no É
        // ("ünïcorn" is no "Ünïcorn", "black" is "Black"): each side with its ASCII letters upper.
        // (Against constants of no ASCII letter alone ('', '0', '|'): as they are, the same answer:
        // a text with a letter is none of them either way.)
        const letterless = v => v.k === 'lit' && typeof v.v === 'string' && !/[A-Za-z]/.test(v.v);
        const asciiLit = v => v.k === 'lit' && typeof v.v === 'string' && /^[\x00-\x7f]*$/.test(v.v);
        if (equalities.has(x.op) && x.op !== 'key' && x.a.slice(1).every(letterless)) { /* compared as they are */ }
        // (asciiEq: e.g. Polars compares a column to pure-ASCII literals via OCTET_LENGTH=LENGTH AND UPPER without REGEXP_REPLACE.)
        else if (this.d.asciiEq && (x.op === 'eq' || x.op === 'ne' || x.op === 'in') && x.a[0].k === 'ref' && x.a.slice(1).every(asciiLit)) {
          return this.d.asciiEq(x.op, A[0], x.a.slice(1).map(v => v.v));
        }
        // (comparedText: the first side as the dialect reads it as text, when it is no column or constant.)
        else if (equalities.has(x.op)) for (let i = 0; i < A.length; i++) A[i] = this.d.asciiUpper(i === 0 && !plain && this.d.comparedText ? this.d.comparedText(A[i]) : A[i], x.a[i].k === 'lit' ? x.a[i].v : undefined);

        // Before and after as text sorts (MIN and MAX's order): "Łukasz" after "Lyon", before "Müller".
        else for (let i = 0; i < A.length; i++) {
          A[i] = this.sortValue(A[i], 'string');
          const L = this.keyLift ?? { local: new Set() }, f = (this.keyLift || this.outerLift || this.sideLift) && x.a[i].k !== 'lit' && refsOf(x.a[i]);
          const O = this.outerLift;
          if (f && f.size && !/SELECT/i.test(A[i])) {
            const side = this.sideLift ? [...this.sideLift.values()].find(v => [...f].every(c => v.local.has(c))) : null;
            if (side) A[i] = side.lift(A[i]);
            else if ([...f].every(c => L.local.has(c))) A[i] = L.lift(A[i]);
            else if (O && [...f].every(c => O.local.has(c))) A[i] = O.lift(A[i]);
          }
        }
      }
      const [a, b] = A;
      // A text constant that ends in a space, compared where the engine pads text with spaces: each
      // side with a character after it (TREATAS({"Desk Fan "}) is no "Desk Fan" in Power BI).
      const spaced = v => v.k === 'lit' && typeof v.v === 'string' && v.v.endsWith(' ');
      // An engine whose text equal ignores trailing spaces (sameText: T-SQL): each equality of text
      // its own, the same text of the same length (a blank stays unknown, as in its =).
      const same = this.d.sameText && x.a[0]?.t === 'string' && (x.op === 'eq' || x.op === 'ne' || x.op === 'in') ? this.d.sameText : null;
      const exact = same && (x.op === 'eq' ? same(A[0], A[1]) : x.op === 'ne' ? `(NOT ${same(A[0], A[1])})` : `(${A.slice(1).map(v => same(A[0], v)).join(' OR ')})`);
      const pad = this.d.padSpace && (x.op === 'eq' || x.op === 'ne' || x.op === 'in') && x.a.some(spaced) ? this.d.padSpace : null;
      const P = pad ? A.map(pad) : A;
      const order = op => x.a[0]?.t === 'string' && this.d.compareText ? this.d.compareText(a, b, op) : `(${a} ${op} ${b})`;
      const s0 = exact || {
        eq: () => `(${P[0]} = ${P[1]})`, ne: () => `(${P[0]} <> ${P[1]})`, key: () => this.d.isNotDistinct(a, b, x.a[0].t),
        isnull: () => `(${a} IS NULL)`, notnull: () => `(${a} IS NOT NULL)`,
        lt: () => order('<'), le: () => order('<='), gt: () => order('>'), ge: () => order('>='),
        and: () => `(${a} AND ${b})`, or: () => `(${a} OR ${b})`, not: () => `(NOT ${a})`,
        in: () => {
          if (!pad) return `(${a} IN (${A.slice(1).join(', ')}))`;
          const rest = A.slice(1).filter((_, i) => !spaced(x.a[i + 1]));
          const exact = A.slice(1).filter((_, i) => spaced(x.a[i + 1])).map(v => `${P[0]} = ${pad(v)}`);
          return `(${[...(rest.length ? [`${a} IN (${rest.join(', ')})`] : []), ...exact].join(' OR ')})`;
        },
        add: () => `(${a} + ${b})`, sub: () => `(${a} - ${b})`, mul: () => `(${a} * ${b})`, div: () => this.d.div(a, b, () => [...refsOf(x.a[0])].map(c => this.cn(c))), neg: () => (this.d.neg ? this.d.neg(a, x.t) : `(-${a})`),
        coalesce: () => `COALESCE(${A.join(', ')})`, nullif: () => `NULLIF(${a}, ${b})`,
        cast: () => this.d.cast(a, x.to, x.a[0].t), concat: () => this.d.concat(a, b),
        call: () => this.call(x.name, A, x.a, x.t),
        true: () => this.d.always, false: () => this.d.never,
      }[x.op]?.();
      // A comparison of a computed double where NaN orders as a number (nanCompare: DuckDB's NaN
      // is equal to itself and above every number): with NaN, as Power BI has it (0 / 0 is not
      // 0 / 0, nor above 0). A constant, or a model column as stored, is no NaN. (A short operand
      // only, a column or a small expression: a long one written twice doubles the SQL of the
      // definitions that compare their own doubles, a date's serial number.)
      const nan = this.d.nanCompare && nanOps.has(x.op) && !exact && !pad
        ? A.filter((s, i) => x.a[i]?.t === 'double' && x.a[i].k !== 'lit' && !finite(x.a[i]) && s.length <= 160) : [];
      const s1 = nan.length ? this.d.nanCompare(s0, nan, x.op === 'ne') : s0;
      // And their result as the dialect holds one of its type (result: a quotient that is a fixed
      // decimal, which Polars computes as a double).
      const s = arith && this.d.result ? this.d.result(s1, x.op, x.t, aggregate) : s1;
      if (this.d.boolValues) return s;
      // Where a condition is no value (T-SQL): a condition asked for as a value is one; a
      // boolean value (COALESCE of conditions, a CASE) asked for as a condition is one too.
      // (contains/like/regexp_like: predicates where there are no boolean values, e.g. T-SQL.)
      if (isCondOp(x.op) || (x.op === 'call' && (x.name === 'contains' || x.name === 'like' || x.name === 'regexp_like'))) return pred ? s : this.d.value(s);
      return pred && x.t === 'bool' ? this.d.cond(s) : s;
    }
    // A column, a constant, a CASE, an EXISTS. Where a condition is no value (T-SQL has no boolean
    // type): an EXISTS is a condition, the others values, each converted to what is asked for.
    const s = this.scalarOf(x, scope, pred);
    if (this.d.boolValues || x.t !== 'bool') return s;
    return pred === (x.k === 'exists') ? s : pred ? this.d.cond(s) : this.d.value(s);
  }

  // A value among values of other kinds, as text.
  variant(v, scope) {
    const s = this.scalar(v, scope);
    if (this.d.variantType && v.t === 'variant') return s;
    return v.t === 'string' || v.t === 'blank' ? s : this.d.text(s, v.t);
  }

  // A standard function, as the dialect writes it.
  call(name, a, nodes, t) {
    const d = this.d, [x, y, z] = a;
    // The dialect's own writing of it (Dialect.standard), when it has one; else the common one.
    const own = d.standard(name, a, nodes, t, v => this.scalar(v, EMPTY));
    if (own != null) return own;
    switch (name) {
      // DAX's runtime error: the dialect's (of the value's type), or a blank where an engine
      // computes a CASE's branches no row takes (Polars, DataFusion: it would always fail).
      // (Under conditions past GUARDS long, which nest an error's own when one holds one: a blank.)
      case 'error': {
        const when = this.guards.length ? this.guards.join(' AND ') : undefined;
        if (when?.length > GUARDS) return d.nullOf(t);
        return d.err ? d.err(x, t, when) : d.fn('error', a, nodes);
      }
      case 'try_cast': return `TRY_CAST(${x} AS ${d.type(t)})`;
      // A value of mixed kinds written as text (variant()): a number when it reads as one.
      case 'variant_number': return `TRY_CAST(${x} AS ${d.type('double')})`;
      case 'variant_text': return `CASE WHEN TRY_CAST(${x} AS ${d.type('double')}) IS NULL THEN ${x} END`;
      case 'strpos': return `instr(${x}, ${y})`;
      case 'substring_from': return `substring(${x}, ${y})`;
      // Every match.
      case 'regexp_replace': return `regexp_replace(${x}, ${y}, ${z}, 'g')`;
      case 'extract_dow': return `dayofweek(${x})`;
      case 'make_date': return `make_date(${a.join(', ')})`;
      case 'ceil': return `ceil(${x})`;
      case 'replace': return `replace(${x}, ${y}, ${z})`;
      case 'split_part': return `split_part(${x}, ${y}, ${z})`;
      case 'date_diff_microsecond': return `date_diff('microsecond', ${x}, ${y})`;
      case 'add_microseconds': return `(${x} + to_microseconds(${y}))`;
    }
    const m = /^(extract|date_trunc|date_diff)_(\w+)$/.exec(name);
    if (m?.[1] === 'extract') return d.fn(m[2], [x], nodes);
    if (m?.[1] === 'date_trunc') return d.fn('start_of', [x, d.str(m[2])], nodes);
    if (m?.[1] === 'date_diff') return d.fn('datediff', [x, y, d.str(m[2])], nodes);
    switch (name) {
      case 'add_days': return d.fn('add_interval', [x, y, d.str('day')], nodes);
      case 'add_months': return d.fn('add_interval', [x, y, d.str('month')], nodes);
      case 'length': return d.fn('len', a, nodes);
      case 'substring': return d.fn('mid', a, nodes);
      case 'trim': return a.length === 2 ? `trim(${x}, ${y})` : d.fn('trim_ends', a, nodes);
      case 'ltrim': return a.length === 2 ? `ltrim(${x}, ${y})` : `ltrim(${x})`;
      // Trailing spaces only (passes/trim.js: text as Power BI loads it), or specified chars.
      case 'rtrim': return a.length === 2 ? `rtrim(${x}, ${y})` : `rtrim(${x})`;
      case 'contains': return d.fn('containsstringexact', a, nodes);
      case 'like': return `(${x} LIKE ${y})`;
      case 'regexp_like': return `regexp_matches(${x}, ${y})`;
      case 'regexp_extract': return `CASE WHEN regexp_matches(${x}, ${y}) THEN regexp_extract(${x}, ${y}) END`;
      case 'regexp_count': return `CAST(len(regexp_extract_all(${x}, ${y})) AS BIGINT)`;
      case 'mod': return `(${x} % ${y})`;
      // Whole-number division (of whole numbers, where / of them is one).
      case 'idiv': return `(${x} / ${y})`;
      case 'trunc': return `trunc(${x})`;
      case 'floor': return `floor(${x})`;
    }
    return d.fn(name, a, nodes);
  }
  scalarOf(x, scope, pred) {
    if (x.k === 'ref') return this.cn(x.col);
    if (x.k === 'exists') {
      // A membership of one value no blank meets (lower.js's member): IN, which the engine reads
      // as a semi-join on the value (EXISTS correlated by it is unnested over every outer row).
      // Its rows' other conditions, on their own columns alone, are the subquery's WHERE.
      const r = x.rel;
      if (x.member && r.k === 'select') {
        const own = new Set(r.src.cols);
        const terms = [], flat = c => (c?.k === 'pop' && c.op === 'and' ? c.a.forEach(flat) : terms.push(c));
        flat(r.pred);
        const nested = e => !!e && typeof e === 'object' && (e.k === 'exists' || (e.a ?? []).some(nested) || (e.w ?? []).flat().some(nested) || nested(e.e));
        const ownOnly = e => !nested(e) && [...refsOf(e)].every(y => own.has(y));
        const at = terms.findIndex(c => c?.k === 'pop' && c.op === 'eq' && c.a[0].k === 'ref' && own.has(c.a[0].col) && ![...refsOf(c.a[1])].some(y => own.has(y)));
        const rest = terms.filter((_, i) => i !== at);
        if (at >= 0 && rest.every(ownOnly)) {
          const [col, v] = terms[at].a;
          const where = rest.length ? ` WHERE ${rest.map(c => this.scalar(c, EMPTY, true)).join(' AND ')}` : '';
          // (Text equal as Power BI has it equal: the dialect's asciiUpper of each side.)
          const exact = v.k === 'ref' && this.row?.cols.includes(v.col) && this.spelledAlike(this.row, v.col, r.src, col.col);
          const fold = (sql, c) => (col.t === 'string' && this.d.asciiUpper && !exact ? this.d.asciiUpper(sql, c?.k === 'lit' ? c.v : undefined) : sql);
          const s = `${fold(this.scalar(v, EMPTY), v)} IN (SELECT ${fold(this.cn(col.col))} FROM (${this.rel(r.src)}) AS ${this.alias('i')}${where})`;
          return pred ? `(${s})` : this.d.orFalse(s);
        }
      }
      return this.d.existsSql ? this.d.existsSql(this.rel(x.rel)) : `EXISTS (${this.rel(x.rel)})`;
    }
    if (x.k === 'scalar') return `(${this.rel(x.rel)})`;
    if (x.k === 'lit') return this.d.literal(x.v, x.t);
    if (x.k === 'param') return this.d.param(x.v, x.t);
    if (x.k === 'case') {
      // (An error of no type of its own, DAX's ERROR(): the CASE's.)
      const typed = v => (v.k === 'pop' && v.op === 'call' && v.name === 'error' && !this.d.type(v.t) ? { ...v, t: x.t } : v);
      const val = v => (x.t === 'variant' ? this.variant(v, scope) : this.scalar(typed(v), scope));
      // In this order, which numbers their aliases.
      const conds = [], vals = [];
      // (Each branch's value written under its condition: none before it taken, its own taken.)
      const under = (g, f) => {
        if (!this.d.computesEveryBranch) return f();
        this.guards.push(g);
        try { return f(); } finally { this.guards.pop(); }
      };
      const not = conds_ => conds_.map(c => `WHEN ${c} THEN FALSE`).join(' ');
      for (const [c, v] of x.w) {
        conds.push(this.scalar(c, scope, true));
        vals.push(under(`(CASE ${not(conds.slice(0, -1))} WHEN ${conds.at(-1)} THEN TRUE ELSE FALSE END)`, () => val(v)));
      }
      if (!(x.e.k === 'lit' && x.e.v === null)) vals.push(under(`(CASE ${not(conds)} ELSE TRUE END)`, () => val(x.e)));
      // An engine that leaves a subquery in a branch correlated (Fabric: a RANKX took 24 s,
      // and 0.5 s so): the branches' values are a row of their own, which the CASE reads.
      let from = '';
      if (!this.d.subqueryInCase && vals.some(isQuery)) {
        const h = this.alias('h'), hoisted = vals.map((v, i) => (isQuery(v) ? i : -1)).filter(i => i >= 0);
        from = ` FROM (SELECT ${hoisted.map(i => `${vals[i]} AS ${this.ident(`v${i}`)}`).join(', ')}) AS ${h}`;
        for (const i of hoisted) vals[i] = `${h}.${this.ident(`v${i}`)}`;
      }
      const w = conds.map((c, i) => `WHEN ${c} THEN ${vals[i]}`).join(' ');
      const e = vals.length > conds.length ? ` ELSE ${vals.at(-1)}` : '';
      return from ? `(SELECT CASE ${w}${e} END${from})` : `CASE ${w}${e} END`;
    }
    throw new Error(`plan-sql: scalar ${x.k}`);
  }
}

// An ORDER BY term with DAX's blanks: DEFAULT puts a numeric blank between the negative
// numbers and zero, and a text blank before every text; FIRST and LAST say.
export function orderTerm(d, v, o) {
  const dir = o.desc ? 'DESC' : 'ASC';
  if (o.blanks === 'first') return d.order(v, dir, 'FIRST');
  if (o.blanks === 'last') return d.order(v, dir, 'LAST');
  if (isNum(o.t)) return `COALESCE(${v}, 0) ${dir}, ${d.value(`(${v} IS NULL)`)} ${o.desc ? 'ASC' : 'DESC'}`;
  return d.order(v, dir, o.desc ? 'LAST' : 'FIRST');
}

// Names unique without regard to case, as SQL compares them.
function uniqNames(names) {
  const seen = new Set();
  return names.map(n => {
    let name = String(n || 'col'), i = 1;
    while (seen.has(lc(name))) name = `${n}_${++i}`;
    seen.add(lc(name));
    return name;
  });
}

// A result column's name in DAX ('Table'[Column], [Name]), and the names a query's columns are
// output under: DAX's (columnNames: 'dax'), or short ones, where two collide the later ones
// saying their table.
export function daxName(c, quote = true) {
  const q = c.lineage && !c.named ? { table: c.lineage.table.name, name: c.lineage.name } : qualifiedName(c.name);
  return q ? `${quote ? `'${q.table}'` : q.table}[${q.name}]` : `[${c.name}]`;
}
export function outputNames(cols, style) {
  if (style === 'dax') return uniqNames(cols.map(c => daxName(c, false)));
  const seen = new Set();
  return uniqNames(cols.map(c => {
    let n = c.name;
    if (seen.has(lc(n)) && c.lineage) n = `${c.lineage.table.name}[${c.name}]`;
    seen.add(lc(n));
    return n;
  }));
}

// The compiled query -> its query plan (plan.js): the work an engine has to do, as relational
// algebra, with nothing of any engine. It makes the decisions a SQL writer would: the aggregates of a
// SUMMARIZECOLUMNS level over the same rows by the level's keys are one grouping (Fusion); any
// other aggregate is over its own rows, under the filter context as it is, for each row.
//
// A table is built as a Block: a relation (`from`), the joins that reach the columns of the
// tables its rows expand to (added as expressions read them), the applies that compute the
// aggregates its expressions take for each of its rows, its conditions, and what it outputs.
// render() makes it a relation: { rel, list }, list the relation's columns that are the
// table's, in order, as references.
import * as ir from './ir.js';
import * as P from './plan.js';
import { Ctx, narrow, EMPTY_CTX } from './context.js';
import { DaxError, semantic, unsupported } from './errors.js';
import { outputNames, daxName } from './plan-sql.js';
import { canon, text } from './passes/fuse.js';
import { free, subst, conjuncts, existsOf } from './passes/decorrelate.js';
import { clone } from './passes/clone.js';
import { orphanHint, relSide } from './model.js';

const lc = s => String(s).toLowerCase();
const withRow = (scope, row, res) => { const s = new Map(scope); s.set(row.id, res); return s; };
const isTrue = x => x.k === 'lit' && x.v === true;
const int = v => ir.lit(v, 'int');
class AmbiguousSecurityPath extends DaxError {}
// The SQL CASE of the plan's own operators: { w: [[cond, value]], e }, typed t.
const when = (w, e, t) => ({ k: 'case', w, e, t, nn: false });

// START AT: the rows from the first that is at or after the values, in the order (a blank comes
// first ascending, last descending); each value counts within the rows equal on those before it.
function startAt(keys, order, vals, lits, typedCursor) {
  const after = i => {
    const k = keys[i], v = vals[i], blank = lits[i].v === null;
    if (order[i].desc) return blank ? P.FALSE : P.or([P.cmp('lt', k, v), P.isNull(k)]);
    return blank ? P.notNull(k) : P.cmp('gt', k, v);
  };
  // At equal numeric values the fixed-decimal member follows an integral cursor in
  // ascending order (and precedes it in descending order).
  const currencyTie = i => typedCursor && keys[i].t === 'decimal' && lits[i].t === 'int';
  const same = i => currencyTie(i) ? P.FALSE : P.key(keys[i], vals[i]);
  const alts = vals.map((_, i) => P.and([...vals.slice(0, i).map((__, j) => same(j)), after(i)]));
  alts.push(P.and(vals.map((_, i) => same(i))));
  for (let i = 0; i < vals.length; i++) if (currencyTie(i) && !order[i].desc)
    alts.push(P.and([...vals.slice(0, i).map((_, j) => same(j)), P.key(keys[i], vals[i])]));
  return P.or(alts);
}

// A table that is a table of constants (rows), through filters and SELECTCOLUMNS-like projections
// over it: each row's place in it appended as a last column, carried up to the table's own last
// column; its index there, or -1 when the table is not one (its rows' order is the engine's).
function carryPosition(table) {
  const chain = [];
  let x = table;
  while (x.k === 'project' || x.k === 'filter') {
    if (x.k === 'project' && x.keep) return -1;
    chain.push(x);
    x = x.src;
  }
  if (x.k !== 'rows' || x.rows.length < 2) return -1;
  x.rows = x.rows.map((r, i) => [...r, ir.lit(i, 'int')]);
  x.cols.push({ name: '__pos', lineage: null, t: 'int' });
  for (const p of chain.reverse()) {
    if (p.k !== 'project') continue;
    p.items.push({ name: '__pos', expr: ir.col(p.row, p.src.cols.length - 1), lineage: null, t: 'int' });
    p.cols.push({ name: '__pos', lineage: null, t: 'int' });
  }
  return table.cols.length - 1;
}

export class Lowerer {
  constructor(model, options = {}) {
    this.model = model;
    this.options = options;
    this.insecure = false;   // inside what is evaluated without row-level security
    this.exactSums = 0;          // > 0 inside a value whose floating-point sums are added exactly
    this.grouping = null;    // GROUPBY's aggregates over CURRENTGROUP(): { aggs, block }
    this.calcBusy = new Set();
    this.defs = [];          // the query's definitions, each before those that read it
    this.defOf = new Map();
    this.fusions = [];       // stack: the Fusion an aggregate goes to, or null (inside a table)
    this.fusedIn = new Map(); // a fused aggregate (its node) -> its group
    this.hint = orphanHint(options); // what the caller knows of each relationship's keys (index.js: orphans)
  }
  // f, its aggregates fused into none (a table's, a subquery's: their rows are their own).
  isolated(f) {
    this.fusions.push(null);
    try { return f(); } finally { this.fusions.pop(); }
  }

  // The rows of a definition (a table VAR, a calculated table), built once and read at each use.
  shared(key, build) {
    let d = this.defOf.get(key);
    if (!d) {
      this.defDepth = (this.defDepth ?? 0) + 1;
      try { d = P.definition(build(), 0); } finally { this.defDepth--; }
      this.defs.push(d);
      d.n = this.defs.length;
      this.defOf.set(key, d);
    }
    return P.shared(d);
  }

  unsecured(f) {
    const was = this.insecure;
    this.insecure = true;
    try { return f(); } finally { this.insecure = was; }
  }

  // --- the query ---------------------------------------------------------------------------

  query({ table, row, order, start = [], width = table.cols.length }) {
    // Rows tied in the ORDER BY keep the order of the table of constants they come from (a table
    // constructor's, an INFO function's: Power BI's answers), carried up as a hidden last column.
    // (`width`: the columns shown, a sort key's kind hidden after them: compiler.evaluates.)
    const pos = order.length ? carryPosition(table) : -1;
    const inner = this.table(table, new Map()).render();
    const outCols = table.cols.slice(0, width);
    const outNames = outputNames(outCols, this.options.columnNames ?? 'short');
    const b = this.fromRendered(inner, table.cols);
    const scope = new Map([[row.id, b.res]]);
    const keys = order.map(o => this.scalar(o.expr, scope, b));
    if (start.length) b.where.push(startAt(keys, order, start.map(v => this.scalar(v, scope, b)), start, true));
    const by = typeof this.options.castOutput === 'object' ? this.options.castOutput : null;
    const cast = this.options.castOutput !== false;
    const items = outCols.map((c, i) => ({
      name: outNames[i], expr: inner.list[i].expr,
      by: by?.[c.t] ?? null,
      cast: !by && cast && ir.isNum(c.t) ? (c.t === 'int' ? 'int' : 'double') : null,
    }));
    return {
      // Rows tied in the query's ORDER BY in the order of their columns' values, so that an answer
      // is the same from one run to the next (an engine leaves ties in any order).
      plan: P.output(b.body(), items, [...keys.map((k, i) => ({ expr: k, desc: order[i].desc, explicit: true })),
        ...(pos >= 0 ? [{ expr: inner.list[pos].expr, desc: false }] : keys.length ? items.filter(it => it.expr.k !== 'lit').map(it => ({ expr: it.expr, desc: false })) : [])], this.defs),
      ordered: order.length > 0, orderKeys: keys.length,
      columns: outCols.map((c, i) => ({ name: outNames[i], dax: daxName(c), type: c.t, lineage: c.lineage ? `'${c.lineage.table.name}'[${c.lineage.name}]` : null })),
    };
  }

  // --- tables ------------------------------------------------------------------------------

  table(x, scope) { return this.isolated(() => this.table1(x, scope)); }
  table1(x, scope) {
    switch (x.k) {
      case 'scan': return this.scanBlock(x.table, x.ctx, scope);
      case 'filter': {
        const b = this.open(this.table(this.ghostCross(x), scope));
        const was = this.filtering;
        this.filtering = b;
        try { b.where.push(this.rowFused(b, x, () => this.scalar(x.pred, withRow(scope, x.row, b.res), b), scope)); } finally { this.filtering = was; }
        return b;
      }
      case 'project': {
        const b = this.open(this.table(x.src, scope));
        const s2 = withRow(scope, x.row, b.res);
        const kept = x.keep ? b.outList().map(o => o.expr) : [];
        const items = this.rowFused(b, x, () => x.items.map(i => this.scalar(i.expr, s2, b)), scope);
        b.setOut(x.cols, [...kept, ...items]);
        return b;
      }
      case 'distinct': {
        let b = this.table(x.src, scope);
        if (!b.open) b = this.wrap(b);
        b.distinct = true;
        b.open = false;
        return b;
      }
      case 'group': return this.group(x, scope);
      case 'topn': {
        const b = this.open(this.table(x.src, scope));
        const s2 = withRow(scope, x.row, b.res);
        // TOPN ranks a blank number as 0 (above a negative one), as Power BI does
        // (edges/filters-topn-blank-ranks-against-negative); a blank text first ascending.
        const order = x.order.map(o => { const expr = this.scalar(o.expr, s2, b); return { expr, desc: o.desc, mode: 'term', t: expr.t }; });
        b.qualify = { order, n: this.scalar(x.n, scope, b) };
        b.open = false;
        return b;
      }
      case 'subindex': return this.subIndex(x, scope);
      // A table and, for each row, the sum of `arg` over its rows whose `on` is at or past the
      // row's in the order (ties in): a window SUM, the order's frame (functions/aggregate.js).
      case 'runsum': {
        const r = this.table(x.src, scope).render();
        // (Ordered by the value with a blank as 0, as the comparison has it.)
        const on = r.list[x.on].expr, zero = { k: 'pop', op: 'coalesce', a: [on, { k: 'lit', v: 0, t: 'int', nn: true }], t: on.t, nn: true };
        const w = P.window(r.rel, [], [{ name: 'run', fn: 'sum', t: x.cols.at(-1).t, a: [r.list[x.arg].expr], order: [{ expr: zero, desc: x.desc }] }]);
        return this.fromList(w, [...r.list, { expr: P.ref(w.fns[0].col), lineage: null, name: 'run' }], x.cols);
      }
      case 'join': {
        // NATURALINNERJOIN, NATURALLEFTOUTERJOIN: on the common columns, a blank matching a blank.
        const l = this.wrap(this.table(x.left, scope));
        const r = this.table(x.right, scope).render();
        l.joins.push({ kind: x.outer ? 'left' : 'inner', rel: r.rel, on: P.and(x.on.map(([i, j]) => P.same(l.res.col(i), r.list[j].expr))) });
        const list = [...l.res.list, ...x.rest.map(j => ({ expr: r.list[j].expr, lineage: x.right.cols[j].lineage, name: x.right.cols[j].name }))];
        l.res = new WrapRes(this, l, list, l.res.state);
        l.cols = x.cols;
        return l;
      }
      case 'cross': {
        const parts = x.srcs.map(s => this.table(s, scope).render());
        let rel = parts[0].rel;
        for (const p of parts.slice(1)) rel = P.join('cross', rel, p.rel);
        return this.fromList(rel, parts.flatMap(p => p.list), x.cols);
      }
      case 'union': {
        const parts = x.srcs.map(s => this.exact(this.table(s, scope).render()));
        return this.fromRel(P.union(parts), x.cols);
      }
      case 'intersect': case 'except': {
        const b = this.wrap(this.table(x.srcs[0], scope));
        for (const s of x.srcs.slice(1)) {
          const r = this.table(s, scope).render();
          // A text matched as = matches it, without regard to case (Power BI: INTERSECT({"red"},
          // VALUES(Product[Color])) is "red"), a blank by a blank.
          const match = (l, rr, t) => (t === 'string' ? P.or([P.same(l, rr), P.eq(l, rr)]) : P.same(l, rr));
          const has = P.exists(P.select(r.rel, P.and(x.cols.map((c, i) => match(r.list[i].expr, b.res.col(i), c.t)))));
          b.where.push(x.k === 'except' ? P.not(has) : has);
        }
        return b;
      }
      case 'rows': return this.rowsBlock(x, scope);
      case 'series': {
        const b = new Block(this, null, x.cols);
        const [start, end, step] = [x.start, x.end, x.step].map(v => this.scalar(v, scope, b));
        // Bounds that are aggregates (CALENDARAUTO's): columns of the one row that holds them.
        return this.fromRel(P.series(start, end, step, x.cols[0].t, x.cols[0].name, b.applies.length ? b.body() : null), x.cols);
      }
      case 'generate': {
        const l = this.wrap(this.table(x.left, scope));
        const r = this.table(x.right, withRow(scope, x.lrow, l.res)).render();
        l.applies.push({ rel: r.rel, outer: x.outer });
        const list = [...l.res.list, ...r.list.map((o, i) => ({ ...o, lineage: x.right.cols[i].lineage }))];
        l.res = new WrapRes(this, l, list, l.res.state);
        l.cols = x.cols;
        return l;
      }
      // A table VAR: evaluated once (one that reads a row around it, for each).
      case 'shared':
        if (ir.freeRows(x.src).size) return this.table(x.src, scope);
        return this.fromRel(this.shared(x, () => this.exact(this.table(x.src, new Map()).render())), x.cols);
      case 'paths': return this.fromRel(this.paths(x), x.cols);
      case 'sc': return this.summarizeColumns(x, scope);
      case 'densify': {
        const r = this.exact(this.table(x.src, scope).render());
        const key = `densify|${this.defs.size}|${r.cols.map(c => c.id).join(',')}`;
        const axisRels = x.axes.map(idxs => {
          const s = this.shared(key, () => r);
          return P.distinct(P.project(s, idxs.map(i => ({ name: r.cols[i].name, expr: P.ref(s.cols[i]), lineage: r.cols[i].lineage, t: r.cols[i].t }))));
        });
        const crossed = axisRels.reduce((a, b) => P.join('cross', a, b));
        const rightBase = this.shared(key, () => r);
        const present = P.newCol('_present', 'int', { nn: true });
        const right = P.projectAs(rightBase, [
          ...rightBase.cols.map(c => ({ col: c, expr: P.ref(c) })),
          { col: present, expr: { k: 'lit', v: 1, t: 'int', nn: true } },
        ]);
        const flatAxes = x.axes.flat();
        const on = P.and(flatAxes.map((ci, k) => P.same(P.ref(crossed.cols[k]), P.ref(right.cols[ci]))));
        const j = P.join('left', crossed, right, on);
        const axisPos = new Map(flatAxes.map((ci, k) => [ci, k]));
        const isNull = P.isNull(P.ref(present));
        const items = x.cols.slice(0, -1).map((col, i) => {
          if (axisPos.has(i)) {
            const ck = P.ref(crossed.cols[axisPos.get(i)]), rk = P.ref(right.cols[i]);
            return { name: col.name, lineage: col.lineage, t: col.t, expr: when([[isNull, ck]], rk, col.t) };
          }
          return { name: col.name, lineage: col.lineage, t: col.t, expr: P.ref(right.cols[i]) };
        });
        items.push({ name: x.cols.at(-1).name, lineage: null, t: 'bool', expr: isNull });
        return this.fromRel(P.project(j, items), x.cols);
      }
      case 'window': return this.windowRows(x, scope);
      case 'prefix': {
        const b = this.wrap(this.table(x.src, scope));
        const vals = x.vals.map(v => this.scalar(v, scope, b));
        b.setOut(x.cols, [...vals, ...b.outList().map(o => o.expr)]);
        if (!isTrue(x.cond)) b.where.push(this.scalar(x.cond, scope, b));
        b.open = false;
        return b;
      }
      case 'onerow': {
        const b = new Block(this, null, x.cols);
        b.setOut(x.cols, x.vals.map(v => this.scalar(v, scope, b)));
        if (!isTrue(x.cond)) b.where.push(this.scalar(x.cond, scope, b));
        b.open = false;
        return b;
      }
      case 'withblank': {
        // VALUES, ALL: the rows, and the table's blank row when it has one.
        const r = this.table(x.src, scope).render();
        const blank = this.blankRow(x.table, x.ctx, scope, bb => { bb.setOut(x.cols, x.lineage.map(l => bb.res.listed(l))); return bb.render(); })
          ?? (x.ghost ? this.ghostRow(x.table, x.ctx, x.lineage, scope) : null);
        if (!blank) return this.fromRendered(r, x.cols);
        return this.fromRel(P.distinct(P.union([this.exact(r), this.exact(blank)])), x.cols);
      }
      case 'currentgroup': throw semantic('CURRENTGROUP() is only valid in an aggregate inside GROUPBY');
    }
    throw unsupported(`plan: table ${x.k}`);
  }

  // The rows of a model table the filter context keeps. self: [row, cols], a row whose columns
  // are the scan's own (cols[i] its i-th), for filters that read the keys the scan is grouped by.
  scanBlock(table, ctx, scope, excluded = null, self = null) {
    const rel = this.source(table);
    const b = new Block(this, rel, table.columns.map(c => ({ name: c.name, lineage: c, t: c.type })));
    b.res = new ScanRes(this, b, table, rel, this.model.state(ctx.mods));
    if (self) {
      const [row, cols] = self, res = b.res;
      scope = withRow(scope, row, { block: b, col: r => res.meta(typeof r === 'number' ? cols[r] : r), meta: m => res.meta(m) });
    }
    b.where.push(...this.conds(table, ctx, b.res, scope, excluded), ...this.securityConds(table, b.res, scope));
    return b;
  }

  // DAX's blank row: the row of blanks Power BI adds to a table on the one side of a
  // relationship whose many side holds keys the table lacks (model.oneSides).
  hasBlankRow(table) { return !this.options.assumeIntegrity && this.model.blankCapable(table); }

  // The blank row under the filter context, when the table has one: a block over one row of
  // NULLs, which the filters hold of as of any row, and which is there when some row of a many
  // side has a key the table lacks (orphans). `out` writes its columns; null when there is none.
  blankRow(table, ctx, scope, out, excluded = null) {
    if (!this.hasBlankRow(table)) return null;
    const stored = table.columns.filter(c => !c.expr);
    const rel = P.values([stored.map(c => ir.lit(null, c.type))], stored.map(c => P.newCol(c.name, c.type, { lineage: c, table })));
    const b = new Block(this, rel, table.columns.map(c => ({ name: c.name, lineage: c, t: c.type })));
    b.res = new ScanRes(this, b, table, rel, this.model.state(ctx.mods));
    b.res.blankRow = true;
    b.where.push(...this.conds(table, ctx, b.res, scope, excluded), ...this.securityConds(table, b.res, scope), this.hasOrphans(table));
    return out(b);
  }

  // Whether the table has its blank row, as a condition of the row's block: the model's to say,
  // with no test of the data. Direct Lake: the row is there whatever the keys, unless every
  // relationship the table is the one side of (an inactive one too) relies on referential
  // integrity (Power BI's Direct Lake models: contoso's Product has it though every sale's product
  // is a product; tpcds's store, whose relationships rely on integrity, has none; its item, the one
  // side of an inactive relationship that does not, has it: adv-info-blank-row-per-dimension).
  hasOrphans(table) { return this.model.blankCapable(table) ? P.TRUE : P.FALSE; }

  // Whether the many side `many` of a relationship holds a key its one side `one` lacks (a NULL or
  // an empty one too): a row of it that finds no row there. As at refresh: no filter, no security.
  orphanTest(one, many) {
    const M = this.source(many.table), O = this.source(one.table);
    const mk = colOf(M, many), ok = colOf(O, one);
    return P.exists(P.select(P.join('left', M, O, P.eq(P.ref(ok), P.ref(mk))), P.isNull(P.ref(ok))));
  }
  // The many side's first n keys (in order) the one side lacks, as text joined by U+001F; a blank
  // key is no orphan (it reads the blank row).
  orphanSample(one, many, n) {
    const M = this.source(many.table), O = this.source(one.table);
    const mk = colOf(M, many), ok = colOf(O, one);
    const missing = P.select(P.join('left', M, O, P.eq(P.ref(ok), P.ref(mk))), P.and([P.isNull(P.ref(ok)), P.notNull(P.ref(mk))]));
    const keys = P.distinct(P.project(missing, [{ name: 'k', expr: P.ref(mk), lineage: null, t: mk.t }]));
    const W = P.window(keys, [], [{ name: 'n', fn: 'row_number', order: [{ expr: P.ref(keys.cols[0]), desc: false }] }]);
    const first = P.select(W, P.cmp('le', P.ref(W.fns[0].col), { k: 'lit', v: n, t: 'int', nn: true }));
    const text = { k: 'pop', op: 'cast', a: [P.ref(keys.cols[0])], t: 'string', nn: true, to: 'string' };
    return P.aggregate(first, [], [{ name: 'sample', fn: 'concat', arg: text, t: 'string',
      extra: { t: 'string', text: 'string', delim: { k: 'lit', v: '\u001f', t: 'string', nn: true }, order: [{ expr: P.ref(keys.cols[0]), desc: false }] } }]);
  }

  // The orphans option's answers as one statement (index.js orphanCheck): a row of a boolean for
  // each relationship read from its many side to its one side (relSide), true where that side holds
  // a key the other lacks; one of a calculated column is not listed (it stays a test in the SQL).
  // `keep(table)`: whether a relationship's two tables are to be checked (all, by default).
  // `only(key)`: whether that relationship is checked (factsCheck's only). With `sample`, each
  // relationship's first `sample` keys its one side lacks (in order) too, as text joined by U+001F:
  // a host that keeps them can test those alone against a new one side.
  orphanCheck(keep = () => true, only = () => true, sample = 0) {
    const rels = [], items = [], samples = [];
    for (const t of this.model.tables.values()) {
      for (const { rel, one, many } of this.model.oneSides(t)) {
        if (one.expr || many.expr) continue;
        if (!keep(one.table) || !keep(many.table)) continue;
        const side = relSide(rel, one, many);
        if (!only(side.key)) continue;
        items.push({ name: `o${rels.length}`, expr: this.orphanTest(one, many), by: null, cast: null });
        if (sample) samples.push(this.orphanSample(one, many, sample));
        rels.push(side);
      }
    }
    // Each sample a one-row aggregate, beside the one row the tests are read from.
    let src = P.oneRow();
    samples.forEach((s, i) => {
      src = P.join('cross', src, s);
      items.push({ name: `sample${i}`, expr: P.ref(s.cols[0]), by: null, cast: null });
    });
    return {
      plan: P.output(src, items, [], this.defs),
      ordered: false,
      columns: items.map(i => ({ name: i.name, dax: null, type: 'bool', lineage: null })),
      rels,
    };
  }

  // A model table's rows: its stored rows; a calculated table's expression (as at refresh: no
  // filter, no security); a calculation group's items.
  source(table) {
    if (table.calc) return this.shared(table, () => {
      const x = this.options.calcTable(table);
      const inner = this.unsecured(() => this.table(x, new Map()).render());
      const strip = s => lc(String(s).replace(/^.*\[(.*)\]$/, '$1'));
      const cols = table.columns.filter(c => !c.expr);
      return P.project(inner.rel, cols.map((c, i) => {
        let j = x.cols.findIndex(o => lc(o.name) === strip(c.source));
        if (j < 0) j = x.cols.findIndex(o => lc(o.name) === lc(c.name));
        if (j < 0 && x.cols.length === cols.length) j = i;
        if (j < 0) throw semantic(`calculated table '${table.name}': its expression has no column ${c.source}`);
        return { name: c.name, expr: inner.list[j].expr, lineage: c, t: c.type, table };
      }));
    });
    if (table.calcGroup) {
      const g = table.calcGroup;
      const cols = [g.column, g.ordinal].filter(Boolean);
      const rows = g.items.map(it => [ir.lit(it.name, 'string'), ...(g.ordinal ? [ir.lit(it.ordinal, g.ordinal.type)] : [])]);
      return P.values(rows, cols.map(c => P.newCol(c.name, c.type, { lineage: c, table })));
    }
    return P.scan(table);
  }

  // Row-level security on a scan of `table`: a row is kept when some role keeps it.
  securityConds(table, res, scope) {
    const roles = this.options.security;
    if (!roles?.length || this.insecure) return [];
    const per = roles.map(role => this.unsecured(() => this.conds(table, role.ctx, res, scope)));
    if (per.some(c => !c.length)) return [];
    return [P.or(per.map(c => P.and(c)))];
  }

  // Two join paths from a secured table to `table` are an error.
  securityTree(table, rel, state) {
    const roles = this.options.security;
    if (!roles?.length || this.insecure) return;
    for (const f of roles.flatMap(r => r.filters)) {
      const two = this.model.securityPaths(f.table, table, state, rel);
      if (!two) continue;
      const path = p => p.map(t => `'${t.name}'`).join('->');
      throw new AmbiguousSecurityPath(`DAX: join paths must form a tree, but '${f.table.name}' has two join paths to '${table.name}' under row-level security: ${path(two[0])} and ${path(two[1])}`);
    }
  }

  // The filter context applied to a scan of `table` (res): every filter on a column of its
  // expanded table, and the filters that reach it over bidirectional and many-to-many
  // relationships.
  conds(table, ctx, res, scope, excluded = null) {
    if (!ctx.filters.length) return [];
    const state = this.model.state(ctx.mods);
    const exp = this.model.expand(table, state, excluded);
    const inExp = c => exp.has(c.table.name);
    const blk = res.block, out = [];
    for (const f of ctx.filters) {
      const D = f.cols.filter(inExp);
      if (!D.length) continue;
      if (f.kind === 'rel' && !f.base && f.idx && D.length < f.cols.length) this.jointConds(f, D, f.cols.filter(c => !inExp(c)), ctx, res, scope, state, exp, excluded, out);
      const ghost = f.kind !== 'bind' ? this.ghostTable(table, D, state, res) : null;
      if (ghost) {
        const at = out.length;
        this.condOf(f, D, table, ctx, res, scope, state, blk, out);
        const cond = P.and(out.splice(at));
        out.push(this.ghostCond(f, D, ghost, res, state, cond, scope));
        continue;
      }
      this.condOf(f, D, table, ctx, res, scope, state, blk, out);
    }
    this.inboundConds(table, ctx, res, scope, excluded, exp, state, out);
    return out;
  }

  // A table filter whose columns reach the scan partly over its expanded table (D) and partly (R)
  // only through a table X whose filters reach it (a many-to-many relationship, or one both ways):
  // its rows are pairs, so a row of the scan is kept where one of them holds its values of D and,
  // on a row of X related to it, X's values of R. Each side alone is the filter's projection
  // (narrow, inboundConds), which keeps rows no pair does (Power BI, edges sql-report/sql-where-or:
  // Country = "France" || Color = "Red" keeps Target's rows of France, and of a brand with a red
  // product).
  jointConds(f, D, R, ctx, res, scope, state, exp, excluded, out) {
    for (const name of exp.keys()) {
      for (const e of this.model.inbound(this.model.table(name), state)) {
        const X = e.there.table;
        if (exp.has(X.name) || excluded?.has(X.name)) continue;
        const reach = this.model.expand(X, state);
        if (!R.every(c => reach.has(c.table.name))) continue;
        const sb = this.scanBlock(X, ctx, scope, new Set([...(excluded ?? []), ...exp.keys()]));
        const xc = [...R, e.there];
        sb.setOut(xc.map(c => ({ name: c.name, lineage: c })), xc.map(c => sb.res.meta(c)));
        const xs = sb.render(), fs = this.table(f.src, scope).render();
        const at = c => fs.list[f.idx[f.cols.indexOf(c)]].expr;
        const mm = e.rel.fromCard === 'many' && e.rel.toCard === 'many';
        const pairs = P.join('inner', fs.rel, xs.rel, P.and(R.map((c, i) => P.same(at(c), xs.list[i].expr))));
        const on = [...D.map(c => P.same(at(c), res.meta(c))), (mm ? P.same : P.eq)(xs.list[R.length].expr, res.meta(e.here))];
        out.push(P.exists(P.select(pairs, P.and(on))));
        return;
      }
    }
  }

  // A filter's conditions on the scan, pushed onto out.
  condOf(f, D, table, ctx, res, scope, state, blk, out) {
    {
      if (f.kind === 'bind') {
        if (f.implied && ctx.filters.includes(f.implied)) return;
        // Where one side can't be blank, = says the same as ≡ (and an engine turns a subquery
        // correlated by = into a join).
        const v = this.scalar(f.val, scope, blk);
        const sure = nonBlankValue(f.val) || !mayHoldNull(D[0]) && !this.blankSide(table, D[0], state);
        out.push(sure ? P.eq(res.meta(D[0]), v) : P.same(res.meta(D[0]), v));
        if (f.guard) out.push(this.scalar(f.guard, scope, blk));
      } else if (f.kind === 'pred' && D.length === f.cols.length) out.push(this.scalar(f.pred, withRow(scope, f.row, res), blk));
      else out.push(this.relCond(f.kind === 'pred' ? narrow(f, D) : f, D, table, res, scope, state));
    }
  }

  // The ghost member (Direct Lake, a table on the one side of relationships that all rely on
  // referential integrity, so with no blank row of its own): a row of the scan whose key finds no
  // row of it (a NULL key too) still reads its columns as blanks, and Power BI's storage engine
  // holds a filter on them as a set of its rows: = and IN, and <, <=, > and >=, leave such a row
  // out; <> and NOT IN keep it (the set's complement); ISBLANK and = BLANK() keep it; a filter of
  // every value of the column is no filter (tpcdssf/ri). On the relationship's own key the
  // filter is the many side's column's, SQL's: only a test of the blank keeps it. The table T, or
  // null when the filter is not of one such table reached through joins of the scan.
  ghostTable(table, D, state, res) {
    if (!(res instanceof ScanRes) || !res.block || res.blankRow || this.options.assumeIntegrity) return null;
    const T = D[0].table;
    if (T === table || D.some(c => c.table !== T || c.expr) || this.hasBlankRow(T)) return null;
    const path = this.model.expand(table, state, null, true).get(T.name);
    if (!path?.length || path.some(h => h.rel.fromCard === 'many' && h.rel.toCard === 'many')) return null;
    // No row can miss: what the caller knows of every step's keys.
    if (path.every(h => this.hint(h.rel, h.to, h.from) === false)) return null;
    return { T, path };
  }

  // cond where the row finds T's row, the ghost's own truth where it does not.
  ghostCond(f, D, { T, path }, res, state, cond, scope) {
    res.meta(D[0]);
    const rel = res.join(path), key = res.joinKey.get(rel);
    if (!key) return cond;
    const keyCol = D.some(c => path.some(h => h.to === c));
    let g;
    if (f.kind === 'pred' && D.length === f.cols.length) {
      g = ghostTruth(f.pred, keyCol) ? P.TRUE : P.FALSE;
      // A column that holds real blanks: the ghost is that blank, kept where a row of T whose
      // column is blank is (tpcdssf ri-ghost-real-blank: ca_state < "M" keeps it; TPC-DS SF1
      // grid-0278, promotion[p_cost] < 205.77).
      if (g === P.FALSE && !keyCol) g = this.realBlankPasses(f, D, T, state, scope);
    }
    // The key's values: the ghost only in a table that tests a measure on it (FILTER(ALL(
    // 'ship_mode'[sm_ship_mode_sk]), [Catalog Sales Quantity] > ..), TPC-DS SF1
    // adv-r2-var-table-reused-ship-mode-filter).
    else if (keyCol) g = ghostTable(f.src, T, keyCol, this.reachesFn(T, true)) === 'dynamic' ? this.ghostIn(f, T, scope) : P.FALSE;
    else {
      const t = ghostTable(f.src, T, keyCol, this.reachesFn(T, true));
      // A table of constants: the ghost is in it where a blank is (the filter's own test).
      if (t == null) return cond;
      g = t === 'dynamic' ? this.ghostIn(f, T, scope) : t ? P.TRUE : P.FALSE;
    }
    if (g === P.FALSE) return P.and([P.notNull(key), cond]);
    return P.or([P.and([P.notNull(key), cond]), P.and([P.isNull(key), g])]);
  }

  // Whether filter f (a predicate on T's columns D) keeps a row of T whose columns D are blank:
  // EXISTS of one, as the ghost member reads the blank a column of real blanks holds.
  realBlankPasses(f, D, T, state, scope) {
    const rel = this.source(T);
    const b = new Block(this, rel, T.columns.map(c => ({ name: c.name, lineage: c, t: c.type })));
    b.res = new ScanRes(this, b, T, rel, state);
    b.where.push(...D.map(c => P.isNull(b.res.meta(c))), this.scalar(f.pred, withRow(scope, f.row, b.res), b));
    b.setOut([{ name: 'one', lineage: null }], [ir.lit(1, 'int')]);
    return P.exists(b.render().rel);
  }

  // EXISTS of a row of table src whose columns of T are all blank.
  blankIn(src, T, scope) {
    const b = this.fromRendered(this.table(src, scope).render(), src.cols);
    b.where.push(...src.cols.map((c, i) => (c.lineage?.table === T ? P.isNull(b.res.col(i)) : null)).filter(Boolean));
    b.setOut([{ name: 'one', lineage: null }], [ir.lit(1, 'int')]);
    return P.exists(b.render().rel);
  }

  // Tables whose rows reach T (its many sides', over relationships).
  // sc: the aggregate's scan, whose CROSSFILTER(.., BOTH) may carry T's filter to X (TPC-DS SF1
  // adv-mu-relationships-crossfilter-store-1: COUNTROWS('store') by the date's ghost).
  reachesFn(T, other = false) { return (X, sc) => (X === T ? !other : this.model.expand(X, this.model.state(null), null).has(T.name) || this.crossReach(T, X, sc)); }
  crossReach(T, X, sc) { return !!sc?.ctx?.mods && X !== T && this.model.reaches(T, X, this.model.state(sc.ctx.mods)); }

  // Whether the rows of table filter f, FILTER(VALUES(T[c]), p) with p of aggregates that read
  // rows reaching T (ghostTable 'dynamic'), hold the ghost: they are computed with it, a row of
  // blanks, as Power BI's query grouped by T[c] has it (tpcdssf fuzz3-0039).
  ghostIn(f, T, scope) {
    const src = withGhost(f.src, T);
    const b = this.fromRendered(this.table(src, scope).render(), src.cols);
    b.where.push(...src.cols.map((c, i) => (c.lineage?.table === T ? P.isNull(b.res.col(i)) : null)).filter(Boolean));
    b.setOut([{ name: 'one', lineage: null }], [ir.lit(1, 'int')]);
    return P.exists(b.render().rel);
  }

  // The ghost member as a group of SUMMARIZECOLUMNS (Lowerer.ghostTable): a table with no blank
  // row whose relationships' many sides hold keys it lacks (a NULL one too) groups those rows
  // under blanks, as Power BI's storage engine reads the many side's keys (tpcdssf/ri, groupby):
  // a row of blanks there when some key is missing and the filters on the table hold the ghost.
  // Null when the table has its blank row, or cannot have the ghost.
  ghostRow(t, kctx, cols, scope = new Map()) {
    if (this.options.assumeIntegrity || this.hasBlankRow(t)) return null;
    const sides = this.model.oneSides(t).filter(({ rel, one, many }) => !(rel.fromCard === 'many' && rel.toCard === 'many') && !one.expr && !many.expr && this.hint(rel, one, many) !== false);
    if (!sides.length) return null;
    let dyn = null;
    for (const f of kctx.filters) {
      if (f.cols.some(c => c.table !== t)) continue;
      const key = f.cols.some(c => this.model.oneSides(t).some(({ one }) => one === c));
      const ok = f.kind === 'pred' ? ghostTruth(f.pred, key) : f.kind === 'bind' ? false : ghostTable(f.src, t, key, this.reachesFn(t, true));
      if (ok === 'dynamic') { (dyn ??= []).push(this.ghostIn(f, t, scope)); continue; }
      // A computed table (not of constants): the ghost where a row of it is blank on t's columns.
      if (ok === null && f.src && f.src.k !== 'rows') { (dyn ??= []).push(this.blankIn(f.src, t, scope)); continue; }
      // A table of constants holds the ghost where it holds a blank.
      if (ok === null ? !(f.src.rows ?? []).some(r => r.some(v => v?.k === 'lit' && v.v === null)) : !ok) return null;
    }
    const rel = P.values([cols.map(c => ir.lit(null, c.type))], cols.map(c => P.newCol(c.name, c.type, { lineage: c, table: t })));
    const R = P.select(rel, P.and([P.or(sides.map(({ one, many }) => this.orphanTest(one, many))), ...(dyn ?? [])]));
    return { rel: R, list: R.cols.map((c, i) => ({ expr: P.ref(c), lineage: cols[i], name: cols[i].name })) };
  }

  // The filters of tables whose filters reach the scan through relationships, pushed onto out.
  inboundConds(table, ctx, res, scope, excluded, exp, state, out) {
    // The table whose filters reach the scan over each of those edges: a CROSSFILTER that lets a
    // table's filters in by two of them makes two paths from it, an error (a Returns row's
    // filter reaches Sales through Product and through Date with both relationships both ways).
    const via = new Map();
    for (const name of exp.keys()) {
      for (const e of this.model.inbound(this.model.table(name), state)) {
        const X = e.there.table;
        if (exp.has(X.name) || excluded?.has(X.name)) continue;
        const skip = new Set([...(excluded ?? []), ...exp.keys()]);
        if (!this.unsecured(() => this.scanBlock(X, ctx, scope, skip)).where.length) continue;
        this.securityTree(this.model.table(name), e.rel, state);
        const query = state.find(s => s.rel === e.rel)?.cross !== e.rel.cross, seen = via.get(X.name);
        if (seen && seen.name !== name && (seen.query || query)) {
          throw new AmbiguousSecurityPath(`DAX: there are ambiguous paths between '${table.name}' and '${X.name}': '${table.name}'->'${seen.name}'->'${X.name}' and '${table.name}'->'${name}'->'${X.name}'`);
        }
        if (!seen) via.set(X.name, { name, query });
        const mm0 = e.rel.fromCard === 'many' && e.rel.toCard === 'many', g = mm0 && res.paired?.get(e.rel);
        if (g && !this.options.security?.length) {
          const reach = new Set(this.model.expand(X, state).keys());
          const on = ctx.filters.filter(f => f.cols.some(c => reach.has(c.table.name)));
          if (on.every(f => f.group === g || f.kind === 'bind' && f.val.row === g)) continue;
        }
        const sb = this.scanBlock(X, ctx, scope, skip);
        sb.setOut([{ name: 'k', lineage: null }], [sb.res.meta(e.there)]);
        const sub = sb.render(), k = sub.list[0].expr, here = res.meta(e.here);
        // A many-to-many relationship matches a blank with a blank.
        const mm = e.rel.fromCard === 'many' && e.rel.toCard === 'many';
        if (res.blankRow && !mm && !e.here.expr) {
          // The blank row is reached by the rows kept whose key the table lacks (a blank one too):
          // a sale of a customer Customer lacks filters Customer to its blank row.
          const O = this.source(e.here.table), ok = colOf(O, e.here);
          out.push(P.exists(P.select(P.join('left', sub.rel, O, P.eq(P.ref(ok), k)), P.isNull(P.ref(ok)))));
          continue;
        }
        if (mm) {
          // X's blank row too, where the filters keep it: its blank meets a blank (Product[Color] =
          // BLANK() keeps Product's blank row, whose blank brand meets Target's rows of no brand).
          const bl = this.blankRow(X, ctx, scope, bb => { bb.setOut([{ name: 'k', lineage: null }], [bb.res.meta(e.there)]); return bb.render(); }, skip);
          if (bl) {
            const u = P.union([this.exact(sub), this.exact(bl)]);
            out.push(P.exists(P.select(u, P.same(P.ref(u.cols[0]), here))));
            continue;
          }
        }
        out.push(P.exists(P.select(sub.rel, mm ? P.same(k, here) : P.eq(k, here))));
      }
    }
    return out;
  }

  // A filter that is a table, on the columns D of the scan's expanded table: the row's values
  // are one of its rows, a blank matching a blank.
  relCond(f, D, table, res, scope, state) {
    if (!f.base) {
      const inline = this.inlineValues(f, D, table, res, scope, state);
      if (inline?.length) return P.and(inline);
      const listed = inline ? null : this.listedValues(f, D, res);
      if (listed) return listed;
      const sub = this.table(f.src, scope).render();
      const blanks = D.some(c => (this.blankSide(table, c, state, res) || mayHoldNull(c)) && mayBeBlank(f.src, f.idx[f.cols.indexOf(c)]));
      return member(D.map(c => res.meta(c)), D.map(c => sub.list[f.idx[f.cols.indexOf(c)]].expr), sub.rel, blanks);
    }
    // Rows of a model table, as the scan's own rows: its conditions, inline. The filter holds
    // every column, or every column but those its others determine (a column of a table whose
    // key it holds, a calculated one of a table whose stored columns it holds, a related table's
    // whose relationship's column it holds); and its rows reach the same rows of the related
    // tables as the scan's (not under another relationship).
    const chain = filterChain(f.src);
    if (chain && table === f.base) {
      const has = c => f.cols.includes(c), paths = this.model.expand(f.base, state, null, true);
      const stored = c => has(c) || c.expr && c.table.columns.every(x => x.expr || has(x));
      const fixedBy = c => c.table !== f.base && paths.get(c.table.name)?.length > 0 && stored(paths.get(c.table.name)[0].from);
      const determined = c => has(c) || c.table.key && c.table.key !== c && has(c.table.key) || stored(c) || fixedBy(c);
      const full = this.model.expand(f.base, state);
      const whole = [...full.keys()].every(n => this.model.table(n).columns.every(determined));
      if (whole && samePaths(full, this.model.expand(f.base, this.model.state(chain.scan.ctx.mods)))) {
        const parts = [...this.conds(table, chain.scan.ctx, res, scope)];
        for (const p of chain.preds) parts.push(this.scalar(p.pred, withRow(scope, p.row, res), res.block));
        return parts.length ? P.and(parts) : P.TRUE;
      }
    }
    // Otherwise matched on the keys of the tables whose key the filter holds, and on the columns
    // of the others.
    const tables = [...new Set(D.map(c => c.table))];
    const covered = tables.filter(V => V.key && f.cols.includes(V.key));
    const minimal = covered.filter(V => !covered.some(W => W !== V && this.model.expand(W, state).has(V.name)));
    const settled = new Set(minimal.flatMap(W => [...this.model.expand(W, state).keys()]));
    const cols = [...minimal.map(V => V.key), ...D.filter(c => !settled.has(c.table.name))];
    const b = this.open(this.table(f.src, scope));
    b.setOut(cols.map(c => ({ name: c.name, lineage: c })), cols.map(c => b.res.meta(c)));
    const sub = b.render();
    // A column read through a relationship is blank for rows that match no row of its table; one
    // that may hold a NULL can be blank on both sides.
    const blanks = cols.some(c => mayHoldNull(c) || this.blankSide(table, c, state, res) && this.blankSide(f.base, c, state));
    const own = member(cols.map(c => res.meta(c)), sub.list.map(o => o.expr), sub.rel, blanks);
    // A cluster reaching this scan over a many-to-many relationship as well: the regular
    // dimensions' tuple is the group's (above), and the relationship's key comes paired with them
    // from the rows of the summarized table whose row of the many-to-many side's table is one of
    // the group's, whatever their group (Power BI: patterns' Budget by category and month, from
    // the sales on the group's dates; edges' Target by date, store and brand, from the sales of
    // the group's products; the probes context-summarize-cluster-budget-* and
    // relationships-summarize-cluster-target-*).
    // A table filter that is no cluster pairs them from its own rows (patterns
    // context-budget-table-filter).
    const keysOf = M => (M.key && f.cols.includes(M.key) ? [M.key] : M.columns.filter(c => f.cols.includes(c)));
    const links = f.base ? this.model.inbound(table, state)
      .filter(e => e.rel.fromCard === 'many' && e.rel.toCard === 'many' && keysOf(e.there.table).length) : [];
    if (!links.length) return own;
    // (The pairs imply the regular tuple of a filter's own rows: no need to test both.)
    const parts = f.group ? [own] : [];
    for (const e of links) {
      let S = f.src, source = [...cols, e.there];
      if (f.group && f.whole) {
        // The summarized table's distinct pairs and many-to-many side's keys, kept where the keys
        // are among the group's distinct ones.
        const keys = keysOf(e.there.table), want = [...new Set([...source, ...keys])];
        const wr = ir.rowOf(f.whole), W = ir.distinct(ir.project(f.whole, wr, want.map(c => ir.itemOf(wr, c))));
        const gr = ir.rowOf(f.src), G = ir.distinct(ir.project(f.src, gr, keys.map(c => ir.itemOf(gr, c))));
        const r2 = ir.rowOf(W, 'table');
        S = ir.filter(W, r2, { k: 'insub', e: keys.map(k => ir.col(r2, want.indexOf(k))), src: G, t: 'bool', nn: true });
        // (Its keys are among the group's: the relationship's own test is said here, when the
        // cluster is all that filters its table: inboundConds.)
        (res.paired ??= new Map()).set(e.rel, f.group);
        source = source.map(c => S.cols[want.indexOf(c)].lineage ?? c);
      }
      const pb = this.open(this.table(S, scope));
      pb.setOut(source.map(c => ({ name: c.name, lineage: c })), source.map(c => pb.res.meta(c)));
      const ps = pb.render();
      parts.push(member([...cols, e.here].map(c => res.meta(c)), ps.list.map(o => o.expr), ps.rel, true));
    }
    return P.and(parts);
  }

  // Values of a table's columns, unfiltered but for conditions on those columns alone
  // (FILTER(ALL(T[c]), T[c] >= x)), as a filter on columns every row of the scan holds a value of:
  // the row's value is one of them when the conditions hold of it (and, read through a
  // relationship, it is not blank). The conditions on the scan's row; null when the filter is not
  // of that kind.
  inlineValues(f, D, table, res, scope, state) {
    if (this.options.security?.length && !this.insecure) return null;
    const chain = valuesChain(f.src);
    if (!chain || chain.scan.ctx.filters.length) return null;
    const T = chain.scan.table;
    if (!chain.cols.every(c => c.lineage?.table === T && D.includes(c.lineage))) return null;
    // A column read through a relationship is blank for the rows of the blank row: they are kept
    // as the predicates say of a blank when the filter has the blank row (below), and dropped when
    // it has not and a blank is no value of its column (a NULL stored in it).
    if (!chain.blank && D.some(c => this.blankSide(table, c, state))) return null;
    if (!chain.preds.every(p => plainOf(p.pred, p.row))) return null;
    const parts = chain.preds.map(p => {
      const r = { block: res.block, col: ref => res.meta(typeof ref === 'number' ? p.row.cols[ref].lineage : ref), meta: m => res.meta(m) };
      return this.scalar(p.pred, withRow(scope, p.row, r), res.block);
    });
    // The scan's own column holds one of its values on every row, a NULL stored in it too. A
    // column read through a relationship holds one where the row has a row of the column's table
    // (not the blank row): its key is not blank, a NULL stored in the column a value all the same
    // (Product[Color] <> "Red" keeps a product of no color). A column that may hold a NULL, of a
    // table with no key, cannot tell the two apart: the general membership. A filter with the
    // blank row (ALL(T[c]) of a table that has one) has a blank whenever a row reads the column
    // blank: the predicates say whether it is kept (a row of the blank row exists only when the
    // blank row does).
    if (chain.blank) return parts;
    for (const c of D) {
      if (c.table === table) continue;
      const k = !mayHoldNull(c) ? c : c.table.key;
      if (!k) return null;
      parts.push(P.notNull(res.meta(k)));
    }
    return parts;
  }

  // A table of constants on one column of the scan (TREATAS({"AR", "CA"}, T[c])) as a list: c IN
  // ('AR', 'CA'), a BLANK() among them keeping the blank. Null when the filter is not of that
  // kind, or a constant is of another type than the column's.
  listedValues(f, D, res) {
    if (D.length !== 1) return null;
    let src = f.src;
    while (src.k === 'shared' || src.k === 'distinct') src = src.src;
    if (src.k !== 'rows') return null;
    const c = D[0], i = f.idx[f.cols.indexOf(c)];
    const vals = src.rows.map(r => r[i]);
    const kind = t => (ir.isNum(t) ? 'num' : t);
    if (!vals.every(v => v?.k === 'lit' && (v.v === null || kind(v.t) === kind(c.type)))) return null;
    const listed = vals.filter(v => v.v !== null), L = res.meta(c);
    const s = listed.length ? { k: 'pop', op: 'in', a: [L, ...listed], t: 'bool', nn: false } : P.FALSE;
    return listed.length < vals.length ? P.or([s, P.isNull(L)]) : s;
  }

  // Whether a scan of `table` can read a blank in column c: through a relationship, for rows that
  // match no row of c's table. A relationship's referential-integrity flag is DirectQuery's (an
  // import model has the blank row all the same); only assumeIntegrity says there is none.
  blankSide(table, c, state, res = null) {
    if (res?.blankRow) return true;
    if (c.table === table) return false;
    const path = this.model.expand(table, state, null, true).get(c.table.name);
    // Each step finds a row of its table unless its many side may hold a key the other lacks.
    return !path || !this.options.assumeIntegrity && path.some(h => this.hint(h.rel, h.to, h.from) !== false);
  }

  // A block whose input row is its output: extend it, or wrap it if it is not.
  open(b) { return b.open && b.plain ? b : this.wrap(b); }
  wrap(b) { return this.fromRendered(b.render(), b.cols); }
  fromRendered(r, cols) { return this.fromList(r.rel, r.list, cols); }
  fromList(rel, list, cols) {
    const b = new Block(this, rel, cols);
    b.res = new WrapRes(this, b, list.map((o, i) => ({ ...o, lineage: cols[i]?.lineage ?? o.lineage ?? null })), this.model.state(null));
    return b;
  }
  fromRel(rel, cols) {
    return this.fromList(rel, rel.cols.map((c, i) => ({ expr: P.ref(c), lineage: cols[i]?.lineage ?? c.lineage, name: c.name })), cols);
  }
  // PATH's rows (ir.paths): each key of the table and its path, the keys from its root down
  // joined by "|". No recursion: the table's (key, parent) rows (all of them, as at refresh), and
  // the path built by doubling. A step's rows: each key k, its ancestor a that many levels up, the
  // keys s from a's child down to k, and whether the chain broke (a parent no row has). The next
  // step joins the step to itself on a (shared: written once), doubling both: log2 of
  // ir.PATH_LEVELS joins, not one a level. A row has a path when the chain ends at a blank parent
  // within ir.PATH_LEVELS levels, unbroken.
  paths(x) {
    const r = this.unsecured(() => {
      const s = this.scanBlock(x.key.table, EMPTY_CTX, new Map());
      s.setOut([{ name: 'k', lineage: null }, { name: 'p', lineage: null }], [s.res.meta(x.key), s.res.meta(x.parent)]);
      return this.exact(s.render());
    });
    const e = P.select(r, P.notNull(P.ref(r.cols[0])));
    const str = v => ({ k: 'lit', v, t: 'string', nn: true });
    const text = v => (x.key.type === 'string' ? v : { k: 'pop', op: 'cast', to: 'string', a: [v], t: 'string', nn: false });
    const cat = (a, b) => ({ k: 'pop', op: 'concat', a: [a, b], t: 'string', nn: true });
    const I = v => ({ k: 'lit', v, t: 'int', nn: true });
    const add = (a, b) => ({ k: 'pop', op: 'add', a: [a, b], t: 'int', nn: true });
    let step = P.project(e, [
      { name: 'k', expr: P.ref(e.cols[0]), t: x.key.type },
      { name: 'a', expr: P.ref(e.cols[1]), t: x.parent.type },
      { name: 's', expr: text(P.ref(e.cols[0])), t: 'string' },
      { name: 'bad', expr: I(0), t: 'int' },
    ]);
    for (let n = 1; n < ir.PATH_LEVELS; n *= 2) {
      const prev = step, key = `path|${x.key.table.name}|${x.key.name}|${x.parent.name}|${n}`;
      const A = this.shared(key, () => prev), B = this.shared(key, () => prev);
      const [ak, aa, as, abad] = A.cols.map(c => P.ref(c)), [bk, ba, bs, bbad] = B.cols.map(c => P.ref(c));
      const j = P.join('left', A, B, P.eq(bk, aa));
      step = P.project(j, [
        { name: 'k', expr: ak, t: x.key.type },
        { name: 'a', expr: ba, t: x.parent.type },
        // (Each side's keys named once, B's blank where it has no row: an engine that writes a
        // step where it is read, not once, would grow the path's expression twofold at each step.)
        { name: 's', expr: cat({ k: 'pop', op: 'coalesce', a: [{ ...cat(bs, str('|')), nn: false }, str('')], t: 'string', nn: true }, as), t: 'string' },
        // The breaks in the chain counted (a whole number, each step's named once: a boolean is
        // written as a value naming its condition twice where an engine has no boolean type).
        { name: 'bad', expr: add(add(abad, { k: 'case', w: [[P.and([P.notNull(aa), P.isNull(bk)]), I(1)]], e: I(0), t: 'int', nn: true }), { k: 'pop', op: 'coalesce', a: [bbad, I(0)], t: 'int', nn: true }), t: 'int' },
      ]);
    }
    const [k, a, s, bad] = step.cols.map(c => P.ref(c));
    return P.project(P.select(step, P.and([P.isNull(a), P.eq(bad, I(0))])), [{ name: 'key', expr: k, t: x.key.type }, { name: 'path', expr: s, t: 'string' }]);
  }

  // A rendered block as a relation of exactly its columns, in order.
  exact(r) {
    if (r.rel.cols.length === r.list.length && r.list.every((o, i) => o.expr.k === 'ref' && o.expr.col === r.rel.cols[i])) return r.rel;
    return P.project(r.rel, r.list.map(o => ({ name: o.name, expr: o.expr, lineage: o.lineage })));
  }

  // GROUPBY: the rows grouped by the keys, the aggregates over CURRENTGROUP() of each group.
  group(x, scope) {
    const b = this.open(this.table(x.src, scope));
    const s2 = withRow(scope, x.row, b.res);
    const keys = x.keys.map(k => ({ name: k.name, expr: this.scalar(k.expr, s2, b), lineage: k.lineage ?? null }));
    const aggs = [], was = this.grouping;
    this.grouping = { aggs, block: b, scope: s2 };
    let items;
    try { items = x.items.map(i => this.scalar(i.expr, s2, b)); } finally { this.grouping = was; }
    const g = P.aggregate(b.body(), keys, aggs);
    // A key column read again in an item is the group's.
    const byCol = new Map(keys.map((k, i) => [k.expr.k === 'ref' ? k.expr.col : null, g.keys[i].col]).filter(([c]) => c));
    const own = new Set(g.cols);
    const after = e => {
      if (e.k === 'ref') {
        if (own.has(e.col)) return e;
        if (byCol.has(e.col)) return P.ref(byCol.get(e.col));
        throw unsupported('plan: a GROUPBY expression that reads a column it is not grouped by');
      }
      if (e.k === 'op' || e.k === 'fn') return { ...e, a: e.a.map(after) };
      if (e.k === 'case') return { ...e, w: e.w.map(([c, v]) => [after(c), after(v)]), e: after(e.e) };
      return e;
    };
    const out = this.fromRel(g, []);
    out.setOut(x.cols, [...g.keys.map(k => P.ref(k.col)), ...items.map(after)]);
    out.open = false;
    return out;
  }

  // The rows of table `src` numbered in the order (`fn`: row_number, dense_rank), ties broken
  // by every column: { rel, list (its columns), rn }.
  ranked(src, row, order, scope, fn) {
    const b = this.wrap(this.table(src, scope));
    const s2 = withRow(scope, row, b.res);
    const base = b.outList();
    const os = order.map(o => this.scalar(o.expr, s2, b));
    b.setOut([...src.cols, ...os.map((_, i) => ({ name: `o${i}` }))], [...base.map(o => o.expr), ...os]);
    const r = b.render(), n = src.cols.length;
    const terms = [...order.map((o, i) => ({ expr: r.list[n + i].expr, desc: o.desc, blanks: o.blanks, t: o.t, mode: 'term' })),
      ...r.list.slice(0, n).map(o => ({ expr: o.expr, mode: 'plain' }))];
    const w = P.window(r.rel, [], [{ name: 'rn', fn, order: terms }]);
    return { rel: w, list: r.list.slice(0, n), rn: w.fns[0].col };
  }

  // SUBSTITUTEWITHINDEX: the rows joined to the index's on the common columns, a blank matching
  // a blank, those replaced by the first matching row's place, from 0.
  subIndex(x, scope) {
    const rk = this.ranked(x.idx, x.row, x.order, scope, 'row_number');
    const first = P.newCol('first', 'int');
    const g = P.aggregate(rk.rel, x.on.map(([, j], k) => ({ name: `k${k}`, expr: rk.list[j].expr })), [{ col: first, fn: 'min', arg: P.ref(rk.rn), extra: { t: 'int' } }]);
    const b = this.wrap(this.table(x.src, scope));
    b.joins.push({ kind: 'inner', rel: g, on: P.and(x.on.map(([i], k) => P.same(b.res.col(i), P.ref(g.keys[k].col)))) });
    b.setOut(x.cols, [...x.rest.map(i => b.res.col(i)), P.sub(P.ref(first), int(1))]);
    b.open = false;
    return b;
  }

  rowsBlock(x, scope) {
    const block = r => {
      const b = new Block(this, null, x.cols);
      b.setOut(x.cols, r.map(v => this.scalar(v, scope, b)));
      b.open = false;
      return b;
    };
    const cols = () => x.cols.map(c => P.newCol(c.name, c.t, { lineage: c.lineage }));
    if (x.rows.every(r => r.every(v => v.k === 'lit'))) return this.fromRel(P.values(x.rows, cols()), x.cols);
    if (x.rows.length === 1) {
      // ROW(...): one row, its aggregates fused where they can be.
      const b = new Block(this, null, x.cols);
      const fusion = new Fusion(this, null, [], []);
      this.fusions.push(fusion);
      let vals;
      try { vals = fusion.scalars(x.rows[0], scope, b); } finally { this.fusions.pop(); }
      fusion.finish(b, () => null);
      b.setOut(x.cols, vals);
      b.open = false;
      return b;
    }
    return this.fromRel(P.union(x.rows.map(r => this.exact(block(r).render()))), x.cols);
  }

  // --- window functions -------------------------------------------------------------------

  // The relation's rows with their number in the partition (ties broken by every column not
  // already covered when parts ∪ order does not already uniquely determine a row), its size,
  // and their rank: { rel, own (the relation's columns), parts, rn, n, rank, drank }.
  numbered(x, scope, run = null) {
    const b = this.wrap(this.table(x.rel, scope));
    const s2 = withRow(scope, x.row, b.res);
    const base = b.outList();
    const os = x.order.map(o => this.scalar(o.expr, s2, b)), ps = x.parts.map(p => this.scalar(p, s2, b));
    b.setOut([...x.rel.cols, ...os.map((_, i) => ({ name: `o${i}` })), ...ps.map((_, i) => ({ name: `p${i}` }))],
      [...base.map(o => o.expr), ...os, ...ps]);
    const r = b.render(), n = x.rel.cols.length;
    const own = r.list.slice(0, n).map(o => o.expr);
    const parts = r.list.slice(n + os.length).map(o => o.expr);
    const order = x.order.map((o, i) => ({ expr: r.list[n + i].expr, desc: o.desc, blanks: o.blanks, t: o.t, mode: 'term' }));
    const covered = new Set();
    const markCovered = e => {
      if (e?.k === 'col' && e.row === x.row && typeof e.ref === 'number') covered.add(e.ref);
    };
    x.parts.forEach(markCovered);
    x.order.forEach(o => markCovered(o.expr));
    const uniq = uniqueColsOf(x.rel);
    const alreadyUnique = uniq && uniq.length > 0 && uniq.every(i => covered.has(i));
    const ties = alreadyUnique ? [] : own.filter((_, i) => !covered.has(i)).map(e => ({ expr: e, mode: 'plain' }));
    const fullOrder = [...order, ...ties];
    const w = P.window(r.rel, parts, [
      { name: 'rn', fn: 'row_number', order: fullOrder },
      { name: 'n', fn: 'count', order: [] },
      { name: 'rank', fn: 'rank', order: order.length ? order : ties },
      { name: 'drank', fn: 'dense_rank', order: order.length ? order : ties },
      // (run: the index of a column summed over the running/moving frame, in the numbering's order.)
      ...(run == null ? [] : [{ name: 'run', fn: 'sum', t: run.t, a: [own[run.i]], order: fullOrder, ...(run.frame ? { frame: run.frame } : {}) }]),
    ]);
    const [rn, cnt, rank, drank, sum] = w.fns.map(f => P.ref(f.col));
    return { rel: w, own, parts, rn, n: cnt, rank, drank, run: sum };
  }

  // The numbered rows that are the current row: its columns hold the outer values, and those
  // with none hold a value they have in the filter context.
  currentRows(x, scope, num) {
    const b = new Block(this, num.rel, []);
    for (const m of x.match) b.where.push(P.same(num.own[m.i], this.scalar(m.val, scope, b)));
    if (x.unbound) {
      const u = this.table(x.unbound.table, scope).render();
      b.where.push(P.exists(P.select(u.rel, P.and(x.unbound.idx.map((i, j) => P.same(u.list[j].expr, num.own[i]))))));
    }
    return b.body();
  }

  // INDEX, OFFSET, WINDOW: the rows at the position, the offset or within the window, in the
  // current row's partition.
  windowRows(x, scope) {
    // A running/moving sum or offset at the current row (functions/aggregate.js windowRun): its row, the sum beside it.
    if (x.fn === 'running') {
      const r = this.numbered(x, scope, { i: x.runArg, t: x.cols.at(-1).t, frame: x.frame });
      const b = new Block(this, r.rel, x.cols);
      const uniq = uniqueColsOf(x.rel);
      const matchSet = new Set(x.match.map(m => m.i));
      const useUniq = uniq && uniq.length > 0 && uniq.every(i => matchSet.has(i));
      const matches = useUniq ? x.match.filter(m => uniq.includes(m.i)) : x.match;
      for (const m of matches) b.where.push(P.same(r.own[m.i], this.scalar(m.val, scope, b)));
      b.setOut(x.cols, [...r.own, r.run]);
      b.open = false;
      return b;
    }
    // Whole-partition WINDOW(1|0, ABS, -1, ABS, ...): every row of the matched partition(s)
    // qualifies regardless of ordering, so skip ROW_NUMBER(), COUNT(*), and ORDER BY (avoiding
    // unnecessary sorts and string collation keys on full-partition aggregates).
    if (x.fn === 'window' && x.fromAbs && x.toAbs
      && x.from.k === 'lit' && (x.from.v === 1 || x.from.v === 0)
      && x.to.k === 'lit' && x.to.v === -1
      && x.order.every(o => o.expr.k === 'col')) {
      const partRel = () => {
        const b0 = this.open(this.table(x.rel, scope)), base = b0.outList(), s2 = withRow(scope, x.row, b0.res);
        const ps = x.parts.map(p => this.scalar(p, s2, b0));
        b0.setOut([...x.rel.cols, ...ps.map((_, i) => ({ name: `p${i}` }))], [...base.map(o => o.expr), ...ps]);
        const r0 = b0.render(), n = x.rel.cols.length;
        return { rel: r0.rel, own: r0.list.slice(0, n).map(o => o.expr), parts: r0.list.slice(n).map(o => o.expr) };
      };
      const r0 = partRel();
      let b0;
      if (x.needCur) {
        const cn = partRel();
        let cur = this.currentRows(x, scope, cn);
        cur = P.distinct(P.project(cur, cn.parts.length ? cn.parts.map((p, i) => ({ name: `p${i}`, expr: p })) : [{ name: 'one', expr: ir.lit(1) }]));
        const parts = cn.parts.length ? cur.cols.map(col => P.ref(col)) : [];
        b0 = new Block(this, P.join('cross', r0.rel, cur), x.rel.cols);
        b0.where.push(...r0.parts.map((p, i) => P.same(p, parts[i])));
      } else b0 = new Block(this, r0.rel, x.rel.cols);
      b0.setOut(x.rel.cols, r0.own);
      b0.open = false;
      return b0;
    }
    const r = this.numbered(x, scope);
    let b, c = null;
    if (x.needCur) {
      // The current rows: of a numbering of their own (the plan's columns are each one relation's).
      const cn = this.numbered(x, scope);
      let cur = this.currentRows(x, scope, cn);
      let parts = cn.parts, crn = cn.rn;
      // INDEX, and WINDOW with both ends absolute: once per current partition.
      if (x.fn === 'index' || x.fn === 'window' && x.fromAbs && x.toAbs) {
        cur = P.distinct(P.project(cur, parts.length ? parts.map((p, i) => ({ name: `p${i}`, expr: p })) : [{ name: 'one', expr: ir.lit(1) }]));
        parts = parts.length ? cur.cols.map(col => P.ref(col)) : [];
        crn = null;
      }
      b = new Block(this, P.join('cross', r.rel, cur), x.rel.cols);
      b.where.push(...r.parts.map((p, i) => P.same(p, parts[i])));
      c = crn;
    } else b = new Block(this, r.rel, x.rel.cols);
    const rn = r.rn, n = r.n;
    // A position from the start (> 0) or from the end (< 0) of the partition of n rows.
    const fromEnd = v => P.add(P.add(n, v), int(1));
    if (x.fn === 'offset') b.where.push(P.eq(rn, P.add(c, this.scalar(x.delta, scope, b))));
    else if (x.fn === 'index') {
      const p = this.scalar(x.pos, scope, b);
      b.where.push(P.eq(rn, when([[P.cmp('gt', p, int(0)), p], [P.cmp('lt', p, int(0)), fromEnd(p)]], ir.lit(null, 'int'), 'int')));
    } else {
      const f = this.scalar(x.from, scope, b), t = this.scalar(x.to, scope, b);
      // An absolute end: its position (0 is the first row); a relative one: from the current row.
      const end = (v, abs) => (abs ? when([[P.cmp('gt', v, int(0)), v], [P.eq(v, int(0)), int(1)]], fromEnd(v), 'int') : P.add(c, v));
      b.where.push(P.and([P.cmp('ge', rn, end(f, x.fromAbs)), P.cmp('le', rn, end(t, x.toAbs))]));
      // Several current rows (a column with no outer value takes each of its values): the rows
      // in any of their windows, each once, not once per window that holds it (Power BI: patterns
      // blind20261207x47751818213-0061, [Visual Moving Avg 3M] at the total is the average of
      // every month's sales).
      if (x.unbound && c) {
        b.setOut([...x.rel.cols, { name: 'rn' }, ...r.parts.map((_, i) => ({ name: `p${i}` }))], [...r.own, rn, ...r.parts]);
        b.open = false;
        const out = b.render();
        const d = P.distinct(P.project(out.rel, out.list.map((o, i) => ({ name: `w${i}`, expr: o.expr }))));
        return this.fromRel(P.project(d, x.rel.cols.map((col, i) => ({ name: col.name, expr: P.ref(d.cols[i]) }))), x.rel.cols);
      }
    }
    b.setOut(x.rel.cols, r.own);
    b.open = false;
    return b;
  }

  // --- SUMMARIZECOLUMNS ----------------------------------------------------------------

  summarizeColumns(x, scope) {
    const levels = x.levels.map(L => this.level(x, L, scope));
    return this.fromRel(levels.length === 1 ? levels[0] : P.union(levels), x.cols);
  }

  // One level: every combination of its keys' values (keyCombinations), each with the values
  // of the expressions there, the rows where every expression is blank left out.
  level(x, L, scope) {
    const active = L.active.map(c => x.keyCols.indexOf(c));
    const counted = L.items.filter(i => !i.ignore);
    // The level's keys: columns of its own, the rows that hold them chosen once its expressions
    // are known (from their groups, or every combination of the keys' values).
    const keyCol = new Map(active.map(ki => [ki, P.newCol(x.keyCols[ki].name, x.keyCols[ki].type, { lineage: x.keyCols[ki] })]));
    const refs = new Map([...keyCol].map(([ki, c]) => [ki, P.ref(c)]));
    const kb = new Block(this, null, x.cols);
    kb.res = new WrapRes(this, kb, x.keyCols.map((c, i) => ({ expr: refs.get(i) ?? ir.lit(null, c.type), lineage: c, name: c.name })), this.model.state(x.ctx0.mods));
    const s = withRow(scope, x.keyRow, kb.res);
    // The filters that decide which combinations of the keys there are (keyFilters).
    const domain = [...new Set([...new Set(L.active.map(c => c.table))].flatMap(t => this.keyFilters(x, t, true)))];
    const fusion = new Fusion(this, x.keyRow, active, x.keyCols, domain);
    this.fusions.push(fusion);
    (this.levels ??= []).push({ x, L, scope, kb, refs, active });
    // The storage engine's terms of a sum (v * 2 + [Archive Source Rows]): the ghost's group is
    // there when one of them is not blank there (fuzz2-0080), not the sum's other terms.
    const extras = [];
    if (counted.length) {
      for (const t of this.ghostTables(x, L)) {
        const sr = X => X !== t && this.model.expand(X, this.model.state(null), null).has(t.name);
        const fact = X => this.model.expand(X, this.model.state(null), null).size > 1;
        for (const it of L.items) if (!it.ignore && !blankWithoutRows(it.expr, t, sr) && !feOnly(it.expr, fact)) for (const e of seTerms(it.expr, t, sr)) extras.push({ t, e });
        // Each expression as the ghost's group has it: an aggregate of rows that do not reach T is
        // blank there until one of rows that do is computed before it, left to right; then it is
        // its value (Power BI, tpcdssf ri-ghost-unrelated-*: DIVIDE(np, SUM(cs)) has SUM(cs),
        // DIVIDE(SUM(cs), np) and SUM(cs) alone do not).
        const reach = this.reachesFn(t);
        L.items.forEach((it, i) => {
          if (it.ignore) return;
          const v = ghostVariant(it.expr, reach, { seen: false }, X => this.model.oneSides(X).length > 0);
          if (v !== it.expr) extras.push({ t, e: v, item: i });
        });
      }
    }
    let items;
    try { items = fusion.scalars([...L.items.map(i => i.expr), ...extras.map(e => e.e)], s, kb); } finally { this.fusions.pop(); this.levels.pop(); }
    const cols = extras.length ? [...x.cols, ...extras.map((e, j) => ({ name: `ghost_${j}`, lineage: null, t: e.e.t }))] : x.cols;
    // The groups: from the fused aggregates when every expression is blank without their rows,
    // and those rows are under all the filters that decide the combinations (an expression that
    // removed one has rows of groups SUMMARIZECOLUMNS does not have); else every combination of
    // the keys' values.
    const own = rel => P.projectAs(rel, active.map((ki, j) => ({ col: keyCol.get(ki), expr: P.ref(rel.cols[j]) })));
    let from = [], direct = null;
    // No keys: the block's one row (Block.body: its groupings of no keys are the row).
    if (!active.length) kb.from = null;
    else if (counted.length && counted.every(i => blankOnly(i.expr))) kb.from = P.values([], [...keyCol.values()]);
    else {
      const supports = counted.length ? counted.map(i => support(i.expr, this.fusedIn)) : [null];
      const full = g => g.keys.length === active.length && !g.outside;
      if (supports.every(sp => sp && [...sp].every(full)) && supports.some(sp => sp.size)) {
        from = [...new Set(supports.flatMap(sp => [...sp]))];
        if (from.length === 1 && !kb.applies.length) { direct = from[0]; kb.from = fusion.directFrom(direct, keyCol); }
        else kb.from = own(fusion.keysOf(from));
      } else {
        const kc = this.keyCombinations(x, L, scope);
        kb.from = P.projectAs(kc.rel, active.map(ki => ({ col: keyCol.get(ki), expr: kc.refs.get(ki) })));
      }
    }
    fusion.finish(kb, ki => refs.get(ki), from, direct);
    kb.setOut(cols, [
      ...x.keyCols.map((c, i) => (active.includes(i) ? refs.get(i) : ir.lit(L.consts?.has(i) ? L.consts.get(i) : null, c.type))),
      ...L.flags.map(f => ir.lit(f, 'bool')),
      ...items.map((v, i) => {
        const t = cols[x.keyCols.length + L.flags.length + i]?.t ?? v.t;
        if (this.options.variantType && t === 'variant' && v.t !== 'variant') return ir.fn('dax_variant', [v], t);
        return v.k === 'lit' && v.v === null ? ir.lit(null, t) : v;
      }),
    ]);
    let r = kb.render();
    if (counted.length) {
      const z = this.fromRendered(r, cols), n0 = x.keyCols.length + L.flags.length;
      const some = idx => P.or(idx.map(i => P.notNull(z.res.col(n0 + i))));
      const all = L.items.map((it, i) => (it.ignore ? -1 : i)).filter(i => i >= 0);
      z.where.push(some(all));
      let blanked = false;
      // The ghost member's group (ghostRow): there by the expressions that read a table whose
      // rows reach the ghost (its many sides'), not by one that does not (an archive's count by
      // store: tpcdssf fuzz2-0079), unless the table has a row of those blanks of its own.
      for (const t of this.ghostTables(x, L)) {
        const ks = L.active.filter(c => c.table === t).map(c => x.keyCols.indexOf(c));
        // Power BI groups the ghost in the storage engine's aggregates by the key: an expression
        // blank where its rows are not (an aggregate, its arithmetic, a time shift of it) shows
        // it; one that is not (IF(ISBLANK(..), 0, ..), COALESCE, RANKX) runs over the key's values,
        // which hold no ghost (tpcdssf fuzz-0033, fuzz-0044).
        const sr = (X, sc) => X !== t && (this.model.expand(X, this.model.state(null), null).has(t.name) || this.crossReach(t, X, sc));
        const kset = new Set(L.active.filter(c => c.table === t));
        const dep = all.filter(i => blankWithoutRows(L.items[i].expr, t, sr, false, kset));
        const terms = extras.map((e, j) => (e.t === t && e.item == null ? n0 + L.items.length + j : -1)).filter(j => j >= 0);

        const needFilter = dep.length < all.length;
        const reach = this.reachesFn(t), fact = X => this.model.expand(X, this.model.state(null), null).size > 1;
        const keyed = agg => keyedAgg(agg, sr, kset);
        const away = all.filter(i => feOnly(L.items[i].expr, fact) || !readsRowsOf(L.items[i].expr, reach) || !readsRowsOf(L.items[i].expr, null, new Set(), keyed));
        const variant = new Map(extras.map((e, j) => [e, j]).filter(([e]) => e.t === t && e.item != null).map(([e, j]) => [e.item, n0 + L.items.length + j]));
        if (!needFilter && !away.length && !variant.size) continue;

        const blankKeys = P.and(ks.map(ki => P.isNull(z.res.col(ki))));
        const real = this.unsecured(() => {
          const sb = this.scanBlock(t, EMPTY_CTX, new Map());
          sb.where.push(...ks.map(ki => P.isNull(sb.res.meta(x.keyCols[ki]))));
          sb.setOut([{ name: 'one', lineage: null }], [ir.lit(1, 'int')]);
          return sb.render().rel;
        });
        if (needFilter) z.where.push(P.or([P.not(blankKeys), P.exists(real), dep.length ? some(dep) : P.FALSE, ...terms.map(j => P.notNull(z.res.col(j)))]));
        if (away.length || variant.size) {
          blanked = true;
          const ghost = P.and([blankKeys, P.not(P.exists(real))]), outs = z.outList().map(o => o.expr);
          z.setOut(cols, outs.map((e, j) => (away.includes(j - n0) ? when([[ghost, ir.lit(null, e.t)]], e, e.t)
            : variant.has(j - n0) ? when([[ghost, z.res.col(variant.get(j - n0))]], e, e.t) : e)));
        }
      }
      if (extras.length) z.setOut(x.cols, z.outList().map(o => o.expr).slice(0, x.cols.length));
      r = z.render();
      // A ghost's group whose expressions all came out blank there is not one (fuzz2-0057).
      if (blanked) {
        const w = this.fromRendered(r, x.cols);
        w.where.push(P.or(all.map(i => P.notNull(w.res.col(n0 + i)))));
        r = w.render();
      }
    }
    return this.exact(r);
  }

  // The tables of a level's keys that can have the ghost member as a group (ghostRow).
  ghostTables(x, L) {
    if (this.options.assumeIntegrity) return [];
    return [...new Set(L.active.map(c => c.table))].filter(t => !this.hasBlankRow(t)
      && this.model.oneSides(t).some(({ rel, one, many }) => !one.expr && !many.expr && this.hint(rel, one, many) !== false));
  }

  // The filters that decide which values the grouping columns of table t take;
  // `of`: the filters they come from (not narrowed to t's columns).
  // A filter of the context around reaches them as it reaches t, but not across a relationship
  // the model makes filter both ways (many to one): Power BI lists every customer segment under a
  // filter that leaves no product, Sales filtering Customer both ways (edges
  // blind20261207x47740273037-0045, empty-crossfilter probes); the expressions see it.
  keyFilters(x, t, of = false) {
    const state = this.model.state(x.ctx0.mods), out = [];
    const oneWay = Object.assign(state.map(s => (s.cross === 'both' && s.rel.cross === 'both' && !(s.rel.fromCard === 'one' && s.rel.toCard === 'one') ? { ...s, cross: 'single' } : s)), { key: `${state.key}|oneway` });
    for (const f of x.ctx0.filters) {
      // A filter of the context on columns, as a filter table: only those of the table limit
      // its groups, not one that reaches it from another table (Power BI: by Target[Brand]
      // under 'Date'[Month Name] = "June", or Product[Brand] = "Contoso" across a many-to-many
      // relationship, every brand of Target is a group; edges probes m2m-groups).
      if (x.outer.includes(f) && f.kind === 'rel' && f.base) {
        if (f.cols.some(c => this.model.reaches(c.table, t, oneWay))) out.push(f);
      } else if (f.kind === 'rel' && f.base) {
        if (f.base === t) out.push(f);
      } else {
        const own = f.cols.filter(c => c.table === t);
        if (own.length) out.push(own.length === f.cols.length || of ? f : narrow(f, own));
      }
    }
    return out;
  }

  // Every combination of the grouping columns' values: within a table those it holds, under the
  // filters on it; across tables, all. -> { rel, refs: key index -> its column }
  keyCombinations(x, L, scope) {
    const byTable = new Map();
    for (const c of L.active) {
      if (!byTable.has(c.table)) byTable.set(c.table, []);
      byTable.get(c.table).push(c);
    }
    let rel = null;
    const refs = new Map();
    for (const [t, cols] of byTable) {
      const kctx = new Ctx(this.keyFilters(x, t), x.ctx0.mods);
      const out = b => { b.setOut(cols.map(c => ({ name: c.name, lineage: c })), cols.map(c => b.res.listed(c))); b.distinct = true; return b.render(); };
      let part = this.exact(out(this.scanBlock(t, kctx, scope)));
      // The table's blank row, a combination of blanks, when it has one.
      const blank = this.blankRow(t, kctx, scope, out) ?? this.ghostRow(t, kctx, cols, scope);
      if (blank) part = P.distinct(P.union([part, this.exact(blank)]));
      cols.forEach((c, j) => refs.set(x.keyCols.indexOf(c), P.ref(part.cols[j])));
      rel = rel ? P.join('cross', rel, part) : part;
    }
    return { rel, refs };
  }

  // --- scalars ---------------------------------------------------------------------------

  // A value, over the columns of the rows in scope; an aggregate it takes is an apply on block
  // `blk` (the block whose expressions it is in).
  scalar(x, scope, blk) {
    // A node read twice in the same scope (a variable used twice) is lowered once, so that the plan
    // holds one node, read twice, not two copies of it.
    if (x.k !== 'op' && x.k !== 'fn' && x.k !== 'case') return planOnly(this.scalar0(x, scope, blk));
    const memo = (this.scalarMemo ??= new Map()).get(x);
    if (memo && memo.scope === scope && memo.blk === blk) return memo.out;
    const out = planOnly(this.scalar0(x, scope, blk));
    this.scalarMemo.set(x, { scope, blk, out });
    return out;
  }
  scalar0(x, scope, blk) {
    switch (x.k) {
      case 'lit': case 'param': return x;
      case 'col': {
        const res = scope.get(x.row.id);
        if (!res) throw new Error(`plan: no row ${x.row.id} in scope`);
        return res.col(x.ref);
      }
      case 'op': return { ...x, shared: false, a: x.a.map(v => this.scalar(v, scope, blk)) };
      case 'fn': {
        // passes/exact.js marks compared and ranked floating-point sums as exact after sharing
        // and belowJoins so identical measures (e.g. RANKX + outer SUMMARIZECOLUMNS) share one scan.
        // Track inSame so groupedFirst does not shred multi-measure SWITCH inside RANKX before fuse.js.
        if (x.name === 'same') {
          this.inSame = (this.inSame ?? 0) + 1;
          try { return this.scalar(x.a[0], scope, blk); } finally { this.inSame--; }
        }
        return { ...x, shared: false, a: x.a.map(v => this.scalar(v, scope, blk)) };
      }
      case 'case': {
        const arm = v => {
          try { return this.scalar(v, scope, blk); } catch (e) {
            if (!(e instanceof AmbiguousSecurityPath)) throw e;
            // Replace the forbidden arm with an error, never with an unrestricted scan.
            return ir.fn('error', [ir.lit(e.message)], v.t);
          }
        };
        return { ...x, shared: false, nativeVariant: !!this.options.variantType && x.t === 'variant', w: x.w.map(([c, v]) => [this.scalar(c, scope, blk), arm(v)]), e: arm(x.e) };
      }
      case 'agg': return this.agg(x, scope, blk);
      case 'exists': return P.exists(this.table(x.src, scope).render().rel);
      case 'blankexists': {
        const r = this.blankRow(x.table, x.ctx, scope, b => { b.setOut([{ name: 'one', lineage: null }], [ir.lit(1, 'int')]); return b.render(); });
        return r ? P.exists(r.rel) : P.FALSE;
      }
      case 'insub': {
        const sub = this.table(x.src, scope).render();
        const left = x.e.map(e => this.scalar(e, scope, blk));
        const blanks = x.e.some((e, j) => !e.nn && mayBeBlank(x.src, j));
        return member(left, sub.list.map(o => o.expr), sub.rel, blanks);
      }
      case 'rankw': return this.rankWindow(x, scope, blk);
      case 'wrank': {
        // The current row's rank; several current rows (rows that differ, or ROWNUMBER's equal
        // rows) give no value.
        if (!blk) throw unsupported('plan: a rank where no row is');
        const num = this.numbered(x, scope);
        const cur = this.currentRows(x, scope, num);
        const r = x.fn === 'rownumber' ? num.rn : x.dense ? num.drank : num.rank;
        const dd = P.distinct(P.project(cur, [...num.own.map((e, i) => ({ name: x.rel.cols[i].name, expr: e })), { name: 'r', expr: r }]));
        const v = P.newCol('rank', 'int');
        blk.applies.push({ rel: P.aggregate(dd, [], [{ col: v, fn: 'onlyone', arg: P.ref(dd.cols.at(-1)), extra: {} }]), outer: false });
        return P.ref(v);
      }
    }
    throw unsupported(`plan: scalar ${x.k}`);
  }

  // RANKX(ALL(T[c]), e) in a SUMMARIZECOLUMNS level grouped by T[c] (functions/aggregate.js
  // byWindow): R, e of the level's groups by every key (a level of its own: its groups and e
  // fused as the level's are), each ranked among those with the same other keys and a value of
  // ALL(T[c]) (RANK or DENSE_RANK over them, partitioned by the other keys); a value of ALL(T[c])
  // with no group in R is a blank, 0 as RANKX compares it (counted: |ALL(T[c])| less those in R).
  // A group whose e is blank has no row in R: ahead of it, the values of R ahead of 0. Joined to
  // the level's groups by their keys.
  rankWindow(x, scope, blk) {
    const lv = this.levels?.at(-1);
    if (!lv || lv.x.keyRow !== x.keyRow || blk !== lv.kb || !lv.active.includes(x.key)) return this.scalar(x.fallback, scope, blk);
    const { x: sc, L, kb, refs, active } = lv, nk = sc.keyCols.length;
    // R: the level's keys and e, the groups where e is not blank.
    const xr = { ...sc, cols: [...sc.cols.slice(0, nk), { name: 'v', lineage: null, t: x.expr.t }] };
    const saved = new Map(this.fusedIn);
    let R;
    try { R = this.level(xr, { active: L.active, items: [{ expr: x.expr }], flags: [], consts: L.consts }, lv.scope); } finally { this.fusedIn = saved; }
    // The values of ALL(T[c]), each once, and whether a group of R has one of them.
    const all = this.table(x.all, lv.scope).render();
    const vals = P.distinct(P.project(all.rel, [{ name: 'c', expr: all.list[0].expr }, { name: 'one', expr: int(1) }]));
    const J = P.join('left', R, vals, P.key(P.ref(R.cols[x.key]), P.ref(vals.cols[0])));
    const others = active.filter(ki => ki !== x.key);
    const order = [{ expr: P.ref(R.cols[nk]), desc: x.desc }];
    const fn = x.dense ? 'dense_rank' : 'rank';
    // Ranked among the groups with a value of ALL(T[c]) (in), and among all of R (a group whose
    // value is not one of them: T[c] blank, its rank the place it would take among them).
    const W1 = P.window(J, [...others.map(ki => P.ref(R.cols[ki])), P.ref(vals.cols[1])], [{ name: 'r_in', fn, order }]);
    const W = P.window(W1, others.map(ki => P.ref(R.cols[ki])), [{ name: 'r_all', fn, order }]);
    const [rIn, rAll] = [W1.fns[0].col, W.fns[0].col].map(P.ref);
    const v = P.ref(R.cols[nk]), inAll = P.notNull(P.ref(vals.cols[1]));
    kb.joins.push({ kind: 'left', rel: W, on: P.and(active.map(ki => P.key(P.ref(R.cols[ki]), refs.get(ki)))) });
    // By the other keys: the groups of R with a value of ALL(T[c]), those whose e is the blank's
    // value (0, ""), and the values ahead of a blank.
    const c2 = clone(J), J2 = c2.rel, at = col => c2.map.get(col) ?? col;
    const v2 = P.ref(at(R.cols[nk]));
    // e ahead of a blank (0, ""), and a blank ahead of e.
    const ahead0 = e => ir.op(x.desc ? 'gt' : 'lt', e, ir.BLANK);
    const blankAhead = e => ir.op(x.desc ? 'lt' : 'gt', e, ir.BLANK);
    const isBlank = e => ir.op('eq', e, ir.BLANK);
    const G = P.aggregate(P.select(J2, P.notNull(P.ref(at(vals.cols[1])))), others.map(ki => ({ name: sc.keyCols[ki].name, expr: P.ref(at(R.cols[ki])) })), [
      { name: 'n', fn: 'count0', arg: int(1), extra: { t: 'int' }, t: 'int' },
      { name: 'zeros', fn: 'count0', arg: when([[isBlank(v2), int(1)]], ir.lit(null, 'int'), 'int'), extra: { t: 'int' }, t: 'int' },
      { name: 'ahead', fn: x.dense ? 'dcount0' : 'count0', arg: when([[ahead0(v2), x.dense ? v2 : int(1)]], ir.lit(null, x.dense ? v2.t : 'int'), x.dense ? v2.t : 'int'), extra: { t: 'int' }, t: 'int' },
    ]);
    const gk = G.cols.slice(0, others.length), [gn, gz, ga] = G.cols.slice(others.length).map(P.ref);
    kb.joins.push(others.length
      ? { kind: 'left', rel: G, on: P.and(others.map((ki, j) => P.key(P.ref(gk[j]), refs.get(ki)))) }
      : { kind: 'cross', rel: G, on: null });
    // |ALL(T[c])|.
    const c3 = clone(vals);
    const N = P.aggregate(c3.rel, [], [{ name: 'n_all', fn: 'count0', arg: int(1), extra: { t: 'int' }, t: 'int' }]);
    kb.joins.push({ kind: 'cross', rel: N, on: null });
    const blanks = P.sub(P.ref(N.cols[0]), P.coalesce(gn, int(0)));
    const r = when([[inAll, rIn]], rAll, 'int');
    const more = x.dense
      ? when([[P.and([blankAhead(v), P.cmp('gt', blanks, int(0)), P.eq(P.coalesce(gz, int(0)), int(0))]), int(1)]], int(0), 'int')
      : when([[blankAhead(v), blanks]], int(0), 'int');
    return when([[P.notNull(v), P.add(r, more)]], P.add(int(1), P.coalesce(ga, int(0))), 'int');
  }

  // An aggregate: over its table's rows, for each row of `blk` (an apply), or GROUPBY's.
  // MINX(VALUES(T[c]), e) and its kind, e an expression of the storage engine's aggregates
  // grouped by T (blankWithoutRows): Power BI runs it as one query grouped by T[c] over the rows
  // that reach T, the ghost member a group of it (tpcdssf fuzz2-0115: AVERAGEX(VALUES('store'[..]),
  // [Store Revenue]) averages the store sales of no store too).
  ghostIter(x) {
    // COUNTROWS(FILTER(VALUES(T[c]), p)), p of aggregates of rows that reach T: the ghost is one
    // of the rows p is tested on (tpcdssf fuzz3-0034, fuzz2-0077).
    if (x.fn === 'countrows') {
      let f = x.src;
      while (f?.k === 'shared') f = f.src;
      if (f?.k !== 'filter') return x;
      let v = f.src;
      while (v?.k === 'shared') v = v.src;
      const t = v?.k === 'distinct' ? v.src?.src?.table : null;
      if (!t || !valuesOf(v, t) || !this.ghostTables({}, { active: [{ table: t }] }).includes(t) || hasCase(f.pred) || !readsRowsOf(f.pred, this.reachesFn(t, true))
        // p filtered by the row (a measure, CALCULATE: its context transition); SUM(..) alone is the
        // same for every value and does not iterate the ghost (tpcdssf ri-ghost-filter-count).
        || !ir.rowRefs(f.pred, f.row.id).size) return x;
      const m = (this.ghostIters ??= new WeakMap());
      if (!m.has(x)) { m.set(x, { ...x, src: withGhost(x.src, t) }); ghostRows.add(f.row); }
      return m.get(x);
    }
    if (!['min', 'max', 'sum', 'avg', 'count'].includes(x.fn) || !x.arg) return x;
    let src = x.src;
    while (src?.k === 'shared') src = src.src;
    if (src?.k !== 'distinct' || src.src?.k !== 'project' || src.src.src?.k !== 'scan') return x;
    const sc = src.src.src, t = sc.table;
    if (!t || !src.cols.every(c => c.lineage?.table === t) || !this.ghostTables({}, { active: [{ table: t }] }).includes(t)) return x;
    // Its body the storage engine's alone: no IF (the formula engine's, over the values it holds:
    // tpcdssf fuzz2-0095).
    // Loose: a sum one of whose terms is (v * 2 + [Archive Source Rows]: TPC-DS SF1 fuzz2-0105).
    if (hasCase(x.arg) || !blankWithoutRows(x.arg, t, X => X !== t && this.model.expand(X, this.model.state(null), null).has(t.name), true)) return x;
    const m = (this.ghostIters ??= new WeakMap());
    if (!m.has(x)) { m.set(x, { ...x, src: { ...ir.withBlank(src, t, sc.ctx), ghost: true } }); if (x.row) ghostRows.add(x.row); }
    return m.get(x);
  }

  // FILTER(VALUES(T[c]), p) and FILTER(CROSSJOIN(VALUES(T[c]), VALUES(U[d]), ..), p), p a measure's
  // (filtered by the row: its context transition) of rows that reach T: Power BI tests p on T's
  // ghost member too, as one of T's values (tpcdssf probe ri-ghost-filter-table).
  ghostCross(x) {
    let c = x.src;
    while (c?.k === 'shared') c = c.src;
    if (hasCase(x.pred) || !ir.rowRefs(x.pred, x.row.id).size) return x.src;
    // FILTER(VALUES(T[c]), p) alone too (tpcdssf probe ri-ghost-filter-table, asked of a model
    // published again: its blank state).
    const t1 = c?.k === 'distinct' ? c.src?.src?.table : null;
    if (t1 && valuesOf(c, t1)) {
      if (!this.ghostTables({}, { active: [{ table: t1 }] }).includes(t1) || !readsRowsOf(x.pred, this.reachesFn(t1, true))) return x.src;
      const m = (this.ghostCrosses ??= new WeakMap());
      if (!m.has(x)) { m.set(x, withGhost(c, t1)); ghostRows.add(x.row); }
      return m.get(x);
    }
    if (c?.k !== 'cross' || c.srcs.length < 2) return x.src;
    const of = s => { while (s.k === 'shared' || s.k === 'withblank') s = s.src; return s.k === 'distinct' ? s.src?.src?.table : null; };
    const ts = c.srcs.map(of);
    if (new Set(ts.filter(Boolean)).size < 2) return x.src;
    let any = false;
    const srcs = c.srcs.map((s, i) => {
      const t = ts[i];
      if (!t || !valuesOf(s, t) || !this.ghostTables({}, { active: [{ table: t }] }).includes(t) || !readsRowsOf(x.pred, this.reachesFn(t, true))) return s;
      any = true;
      return withGhost(s, t);
    });
    if (!any) return x.src;
    const m = (this.ghostCrosses ??= new WeakMap());
    if (!m.has(x)) { m.set(x, { ...c, srcs }); ghostRows.add(x.row); }
    return m.get(x);
  }

  // Whether aggregate x iterates VALUES of a table's key column.
  overKey(x) {
    let v = x.src;
    while (v?.k === 'shared') v = v.src;
    const t = v?.k === 'distinct' ? v.src?.src?.table : null;
    return !!t && v.cols.every(c => c.lineage?.table === t && this.model.oneSides(t).some(({ one }) => one === c.lineage));
  }

  agg(x, scope, blk) {
    if (x.src.k === 'currentgroup') {
      if (!this.grouping) throw semantic('CURRENTGROUP() is only valid in an aggregate inside GROUPBY');
      const col = P.newCol(x.fn, x.t);
      this.grouping.aggs.push({ col, ...this.aggParts(x, scope, this.grouping.block) });
      return P.ref(col);
    }
    const fusion = this.fusions.at(-1);
    if (fusion) {
      const v = fusion.add(x, scope, blk);
      if (v) return v;
    }
    if (!blk) throw unsupported('plan: an aggregate where no row is');
    // The same aggregate (the same node: a measure an expression names more than once, a
    // calculation item's SELECTEDMEASURE in several items) for the same rows in scope: computed
    // once.
    // At the top (no row around it, ROW's), as in a row: over VALUES, ALL or DISTINCT of a column
    // of T, MINX, MAXX and COUNTROWS(FILTER(.., p)) go over T's ghost member too; SUMX, AVERAGEX
    // and COUNTX over T's key do not, over any other column they do (tpcdssf probes
    // ri-ghost-top-matrix-measure, -calculate, -filtered; TPC-DS SF1
    // adv-mu-check-average-fixed-decimal-half-1: AVERAGEX(VALUES('store'[s_store_sk]), ..) of 12).
    if (scope.size || !['sum', 'avg', 'count'].includes(x.fn) || !this.overKey(x)) x = this.ghostIter(x);
    const memo = blk.memo ??= new Map(), seen = memo.get(x);
    const exact = this.exactSums > 0;
    if (seen && seen.scope === scope && seen.exact === exact) return seen.v;
    const v = this.isolated(() => this.agg1(x, scope, blk));
    memo.set(x, { scope, exact, v });
    return v;
  }
  agg1(x, scope, blk) {
    const b = this.open(this.table(x.src, scope));
    const s2 = withRow(scope, x.row, b.res);
    const col = P.newCol(x.fn === 'single' ? 'value' : x.fn, x.t);
    const a = x.fn === 'single' ? { fn: 'single', arg: this.scalar(x.arg, s2, b), extra: {} } : this.rowFused(b, x, () => this.aggParts(x, s2, b), scope);
    const rel = (x.src.k === 'scan' && ir.freeRows(x).size && this.groupedFirst(b, a, col, x.src.table)) || P.aggregate(b.body(), [], [{ col, ...a }]);
    // An apply the same as one the block has already (the same operators over the same tables, up
    // to their columns' ids, reading the same outer columns: a measure a calculation item names
    // again, PY in the PY, YoY and YoY % items) is that one, as the compiled SQL writes a
    // subquery repeated once.
    const t = this.hoist(x, scope, blk) ?? blk;
    // A value of one row that reads nothing (the last date of the date table, under TOTALYTD): a
    // condition reading it can have a copy of its own (groupedFirst's semi-join).
    if (!free(rel).size) (this.closedRels ??= new Map()).set(col, rel);
    const key = canon(rel, true).key;
    const seen = (t.applyKeys ??= new Map()).get(key);
    if (seen) return P.ref(seen);
    t.applyKeys.set(key, rel.cols[0]);
    t.applies.push({ rel, outer: false });
    return P.ref(col);
  }

  // What f computes for each row of block b (the rows of iterator x, of a FILTER or an
  // ADDCOLUMNS): the aggregates a row's
  // expressions take that a mapping takes (a filter that reads the row: the LASTNONBLANK of a
  // currency's rate for each date) fused as SUMMARIZECOLUMNS' are, one grouping by the row's
  // columns, joined to the rows (as for an engine that decorrelates the rest
  // itself). A row of a few columns of the model's.
  rowFused(b, x, f, scope) {
    const row = x.row;
    if (!row?.cols.length || row.cols.length > 4 || row.cols.some(c => !c.lineage)) return f();
    const keyCols = row.cols.map(c => c.lineage);
    const fusion = new Fusion(this, row, keyCols.map((_, i) => i), keyCols, [], { ofRows: true, mappedOnly: true, src: x.src, outerRows: new Set(scope.keys()) });
    this.fusions.push(fusion);
    let out;
    try { out = f(); } finally { this.fusions.pop(); }
    for (const g of fusion.groups) {
      if (g.outer.length) {
        // By the outer values too: the grouping (one definition) read for each row, at the row's
        // keys and the outer values (a lateral subquery: a join's ON reads no row around it).
        const rd = this.shared(g, () => clone(fusion.relOf(g)).rel), n = g.keyExprs.length;
        const proj = P.projectAs(rd, [...rd.cols.slice(0, n).map(c => ({ col: P.newCol(c.name, c.t), expr: P.ref(c) })), ...g.aggs.map((a, i) => ({ col: a.col, expr: P.ref(rd.cols[n + i]) }))]);
        const on = [...g.keys.map((ki, j) => P.key(P.ref(proj.cols[j]), b.res.col(ki))), ...g.outer.map((v, j) => P.key(P.ref(proj.cols[g.keys.length + j]), v))];
        b.applies.unshift({ rel: P.select(proj, P.and(on)), outer: true });
        continue;
      }
      const rel = fusion.relOf(g);
      if (!g.keys.length) b.joins.push({ kind: 'cross', rel, on: null });
      else b.joins.push({ kind: 'left', rel, on: P.and(g.keys.map((ki, j) => P.key(P.ref(rel.cols[j]), b.res.col(ki)))) });
    }
    return out;
  }

  // An aggregate that reads the row around it (block b of a scan of `table`, parts a) over the
  // table's rows grouped first, or null to write it as it is. Each outer
  // row otherwise reads the table's every row: last year's sales by month is the fact joined to
  // its dates for each month. The table is grouped once, one definition, by the columns of its
  // own that the joins and the conditions on other rows read (its date key), under the
  // conditions on its own columns alone; the aggregate then adds up those groups. For sums,
  // counts, minima and maxima of the table's own columns, by three columns at most.
  // Whether plan column `one` is the one side of a relationship whose many side is `many` (by
  // their model columns): a join on one = many meets one row of it or none.
  oneSideOf(one, many) {
    const o = one?.lineage, m = many?.lineage;
    return !!o && !!m && this.model.relationships.some(r => (r.toCard === 'one' && r.to === o && r.from === m) || (r.fromCard === 'one' && r.from === o && r.to === m));
  }

  groupedFirst(b, a, col, table) {
    const OVER = { sum: 'sum', min: 'min', max: 'max', count: 'sum', countrows: 'sum', count0: 'sum' };
    if (this.inSame || !OVER[a.fn] || a.extra?.exact || a.extra?.k || a.extra?.delim || b.distinct || b.qualify || b.applies.length || b.from?.k !== 'scan') return null;
    const base = new Set(b.from.cols);
    const own = e => { const r = scalarReads(e); return !r.query && [...r.cols].every(c => base.has(c)); };
    if (a.arg && !own(a.arg)) return null;
    const outer = b.where.filter(c => !own(c)), inner = b.where.filter(own);
    // Not by a column that names one row (the table's key, the one side of a relationship).
    const unique = [table.key, ...this.model.oneSides(table).map(o => o.one)].filter(Boolean);
    // A condition on a table joined by one equality to a column of the scan's, that a blank fails
    // and that reads nothing else (the dates of a DATESBETWEEN): the grouping has it instead, as a
    // semi-join, so it groups only the rows it keeps; the table's join (to its one side: one row
    // or none) no longer reads it, nor its key grouped by, when nothing else reads the table.
    const exact = new Set();
    for (const j of b.joins) {
      const on = j.on;
      if (on?.k !== 'pop' || on.op !== 'eq') continue;
      const [to, fk] = on.a;
      if (to.k !== 'ref' || fk.k !== 'ref' || !j.rel.cols.includes(to.col) || !base.has(fk.col)) continue;
      // (It may read values of one row that read nothing, closedRels: a copy of each, crossed in.)
      const mine = new Set(j.rel.cols), closedOf = c => this.closedRels?.get(c);
      // A condition a blank may pass (a filter table matched by ≡: a TREATAS of brands, a FILTER of
      // classes) keeps the rows of no row of the table too (a blank meets a blank: the condition
      // above decides them, and stays).
      const ofJ = c => { const r = scalarReads(c); return [...r.cols].some(x => mine.has(x)) && [...r.cols].every(x => mine.has(x) || closedOf(x)); };
      const cs = outer.filter(c => ofJ(c) && blankFails(c)), loose = outer.filter(c => ofJ(c) && !blankFails(c));
      const member = conds => {
        let { rel, map: m } = clone(j.rel);
        const ones = [...new Set(conds.flatMap(c => [...scalarReads(c).cols].filter(x => !mine.has(x))))];
        for (const one of [...new Set(ones.map(closedOf))]) {
          const { rel: cp, map: m2 } = clone(one);
          for (const [k, v] of m2) m.set(k, v);
          rel = P.join('cross', cp, rel);
        }
        return P.exists(P.select(rel, P.and([...conds.map(c => subst(c, m)), P.eq(P.ref(m.get(to.col)), fk)])));
      };
      if (cs.length) {
        inner.push({ ...member(cs), member: true });
        if (j.kind === 'left' && this.oneSideOf(to.col, fk.col)) cs.forEach(c => exact.add(c));
      }
      if (loose.length && !cs.length) {
        const { rel: jn, map: m3 } = clone(j.rel);
        inner.push(P.or([member(loose), P.not(P.exists(P.select(jn, P.eq(P.ref(m3.get(to.col)), fk))))]));
      }
    }
    const above = outer.filter(c => !exact.has(c));
    // The joins what stays above reads (a left join to a one side adds no row: one it does not
    // read is no work).
    // (Nor another join's ON: a snowflake's table joined to this one's columns.)
    const readBy = j => new Set([...above, ...b.joins.filter(x => x !== j).map(x => x.on).filter(Boolean)].flatMap(c => [...scalarReads(c).cols]));
    const joins = b.joins.filter(j => !(j.kind === 'left' && j.on?.k === 'pop' && j.on.op === 'eq' && j.on.a.every(x => x.k === 'ref')
      && base.has(j.on.a[1].col) && this.oneSideOf(j.on.a[0].col, j.on.a[1].col) && !(rd => j.rel.cols.some(c => rd.has(c)))(readBy(j))));
    const cols = [...new Set([...joins.map(j => j.on), ...above].flatMap(e => [...scalarReads(e).cols].filter(c => base.has(c))))];
    if (!cols.length || cols.length > 3) return null;
    // By more than one column only where a condition is a set of values (the dates of last year):
    // rows that each name one value of every column find their few rows faster in the table.
    if (cols.length > 1 && !above.some(c => scalarReads(c).query)) return null;
    if (cols.some(c => unique.includes(c.lineage))) return null;
    const v = P.newCol(a.fn, col.t);
    const G = P.aggregate(inner.length ? P.select(b.from, P.and(inner)) : b.from,
      cols.map(c => ({ name: c.name, expr: P.ref(c), lineage: c.lineage })), [{ col: v, fn: a.fn, arg: a.arg, extra: a.extra }]);
    const s = this.shared(`grouped|${canon(G, true).key}`, () => G);
    const map = new Map(cols.map((c, i) => [c, s.cols[i]]));
    let r = s;
    for (const j of joins) r = P.join(j.kind, r, j.rel, subst(j.on, map));
    if (above.length) r = P.select(r, P.and(above.map(c => subst(c, map))));
    const sv = P.ref(s.cols[cols.length]);
    if (a.fn !== 'count0') return P.aggregate(r, [], [{ col, fn: OVER[a.fn], arg: sv, extra: { ...a.extra, t: col.t } }]);
    const t = P.newCol('sum', col.t);
    return P.projectAs(P.aggregate(r, [], [{ col: t, fn: 'sum', arg: sv, extra: { t: col.t } }]), [{ col, expr: P.coalesce(P.ref(t), ir.lit(0, col.t)) }]);
  }

  // The block an aggregate in a filter's condition is computed in when it reads none of the row
  // the filter tests (a window's bound, the current dates' last, beside each date of the window):
  // the innermost block whose row it reads, in the same definition and still to be rendered, once
  // for each of its rows, not for each row the filter tests. Null: the block it is in. (A value
  // in an aggregate's argument stays: SQL reads an aggregate of the row around it as that row's.)
  hoist(x, scope, blk) {
    if (this.filtering !== blk) return null;
    const blocks = [...ir.freeRows(x)].map(id => scope.get(id)?.block).filter(Boolean);
    if (!blocks.length || blocks.includes(blk)) return null;
    const t = blocks.reduce((a, b) => (b.serial > a.serial ? b : a));
    return t.rendered || t.defDepth !== blk.defDepth ? null : t;
  }

  aggParts(x, scope, b) {
    const arg = x.arg ? this.scalar(x.arg, scope, b) : null;
    const extra = { t: x.arg?.t, ...(this.exactSums ? { exact: true } : {}) };
    if (x.fn === 'concat') {
      extra.delim = this.scalar(x.a[0], scope, b);
      extra.order = (x.order ?? []).map(o => ({ expr: this.scalar(o.expr, scope, b), desc: o.desc }));
      extra.text = x.arg.t;
    } else if (x.fn === 'ordered_sum') extra.order = x.order.map(o => ({ expr: this.scalar(o.expr, scope, b), desc: o.desc }));
    else if (/^pctx?_/.test(x.fn)) extra.k = this.scalar(x.a[0], scope, b);
    return { fn: x.fn, arg, extra };
  }
}

// --- fusion ------------------------------------------------------------------------------

// The aggregates of one SUMMARIZECOLUMNS level that can share a grouping: over
// a scan, reading no row but the level's keys, which they filter it by. A group is one grouping:
// the scan's table and its other filters (compared as plan, up to columns' ids), by the keys
// that filter it, joined to the level's rows on them (a blank matching a blank); an aggregate
// the same in it as another is the other.
class Fusion {
  // o: { ofRows (an iterator's row, rowFused), mappedOnly (only aggregates a mapping takes), src
  // (the iterator's table) }.
  constructor(lw, keyRow, active, keyCols, domain = [], o = {}) {
    this.lw = lw;
    this.keyRow = keyRow;
    this.active = active;
    this.keyCols = keyCols;
    this.domain = domain;
    this.ofRows = !!o.ofRows;
    this.mappedOnly = !!o.mappedOnly;
    this.src = o.src ?? null;
    this.outerRows = o.outerRows ?? null;   // the rows around the iterator: the only ones an outer key can read
    this.groups = [];
  }

  // Seed a scan with an already requested unrestricted aggregate before its fact slices.
  // Only change lowering order; add/condsOn still decide compatibility and the output stays in place.
  scalars(exprs, scope, blk) {
    const result = new Array(exprs.length);
    const slices = new Set();
    for (const [i, x] of exprs.entries()) {
      if (x.k !== 'agg' || x.src.k !== 'scan' || !MERGES.has(x.fn) || !NULL_EMPTY.has(x.fn)) continue;
      const { table, ctx } = x.src;
      if (ctx.filters.some(f => f.kind === 'pred' && f.cols.some(c => c.table === table))) {
        slices.add(table);
      } else if (slices.has(table) && ctx.filters.every(f => f.kind === 'bind' && f.val.k === 'col' && f.val.row === this.keyRow)) {
        result[i] = this.lw.scalar(x, scope, blk);
        slices.delete(table);
      }
    }
    return exprs.map((x, i) => result[i] ?? this.lw.scalar(x, scope, blk));
  }

  // The mapping of filter f (a table filter, on its column c, reading keys `refs` of the key
  // row): every combination of those keys' values (under the filters that decide the level's
  // combinations: a level's seven dates, not the calendar's) beside each value f's table holds
  // for them, f's table under each one's (an apply). One definition, read where it is joined:
  // { rel, k: [its keys], v }.
  mapping(f, refs, c, state, outerIds = []) {
    const lw = this.lw;
    const byTable = new Map();
    for (const i of refs) {
      const t = this.keyCols[i].table;
      if (!byTable.has(t)) byTable.set(t, []);
      byTable.get(t).push(i);
    }
    const dom = new Ctx(this.domain);
    let D = null;
    const kcol = new Map();
    // An iterator's rows that are not one row of each table (a self-join's, GENERATE's) hold
    // values no row has: their own distinct values then; rows that read a row around them have
    // none a definition can list (not fused).
    if (this.ofRows && !ownRows(this.src)) {
      if (ir.freeRows(this.src).size) return null;
      const b = lw.isolated(() => lw.open(lw.table(this.src, new Map())));
      b.setOut(refs.map(i => ({ name: `k${i}`, lineage: null })), refs.map(i => b.res.col(i)));
      b.distinct = true;
      D = lw.exact(b.render());
      refs.forEach((i, j) => kcol.set(i, D.cols[j]));
      byTable.clear();
    }
    for (const [t, is] of byTable) {
      const out = b => { b.setOut(is.map(i => ({ name: `k${i}`, lineage: null })), is.map(i => b.res.meta(this.keyCols[i]))); b.distinct = true; return b.render(); };
      let part = lw.exact(out(lw.isolated(() => lw.scanBlock(t, dom, new Map()))));
      // The table's blank row too, when it has one: a group of blanks has its mapping as any other
      // (the blank store's dates a year back are every store's).
      // Or its ghost member (Lowerer.ghostRow): the rows of no row of it are a group of blanks
      // too (tpcdssf fuzz-0075).
      const blank = lw.isolated(() => lw.blankRow(t, dom, new Map(), out)) ?? lw.isolated(() => lw.ghostRow(t, dom, is.map(i => this.keyCols[i])));
      if (blank) part = P.distinct(P.union([part, lw.exact(blank)]));
      is.forEach((i, j) => kcol.set(i, part.cols[j]));
      D = D ? P.join('cross', D, part) : part;
    }
    // The rows around the iterator the filter reads (outerIds): their columns' values, the
    // mapping's keys too (every value of them and the blank row's), each row bound to them where
    // the filter is lowered.
    const outs = [];
    for (const id of outerIds) {
      const row = rowById(f, id);
      if (!row?.cols) return null;
      // Only the columns whose values change the filter's rows (the outer year, not its city and
      // class, which filter no table of the dates).
      const filt = keysThatFilter(f, id, lw.model), all = [...ir.rowRefs(f, id)];
      const used = (filt.size ? all.filter(r => filt.has(r)) : all).map(r => (typeof r === 'number' ? r : row.cols.findIndex(k => k.lineage === r)));
      if (used.some(i => i < 0 || !row.cols[i]?.lineage?.table)) return null;
      const byT = new Map();
      for (const i of new Set(used)) { const t = row.cols[i].lineage.table; if (!byT.has(t)) byT.set(t, []); byT.get(t).push(i); }
      const ocol = new Map();
      for (const [t, is] of byT) {
        const out = b => { b.setOut(is.map(i => ({ name: `o${i}`, lineage: null })), is.map(i => b.res.meta(row.cols[i].lineage))); b.distinct = true; return b.render(); };
        let part = lw.exact(out(lw.isolated(() => lw.scanBlock(t, dom, new Map()))));
        const blank = lw.isolated(() => lw.blankRow(t, dom, new Map(), out));
        if (blank) part = P.distinct(P.union([part, lw.exact(blank)]));
        is.forEach((i, j) => ocol.set(i, part.cols[j]));
        D = D ? P.join('cross', D, part) : part;
      }
      outs.push({ row, ocol });
    }
    if (!D) return null;
    const db = new Block(lw, D, []);
    db.res = new WrapRes(lw, db, this.keyCols.map((k, i) => ({ expr: kcol.has(i) ? P.ref(kcol.get(i)) : ir.lit(null, k.type), lineage: k, name: k.name })), state);
    let sc = withRow(new Map(), this.keyRow, db.res);
    for (const o of outs) sc = withRow(sc, o.row, new WrapRes(lw, db, o.row.cols.map((k, i) => ({ expr: o.ocol.has(i) ? P.ref(o.ocol.get(i)) : ir.lit(null, k.t ?? k.lineage?.type ?? 'string'), lineage: k.lineage ?? null, name: k.name })), state));
    const sb = lw.isolated(() => lw.table(f.src, sc).render());
    // A filter of a table's rows (f.base) has no idx: its columns are the table's, by lineage.
    const cs = Array.isArray(c) ? c : [c];
    const ats = cs.map(y => (f.idx ? f.idx[f.cols.indexOf(y)] : f.src.cols.findIndex(z => z.lineage === y)));
    if (ats.some(at => at < 0 || !sb.list[at])) return null;
    db.applies.push({ rel: sb.rel, outer: false });
    const oList = outs.flatMap(o => [...o.ocol].map(([i, col]) => ({ row: o.row, ref: i, t: o.row.cols[i].t ?? o.row.cols[i].lineage.type, col })));
    db.setOut([...refs.map(i => ({ name: `k${i}`, lineage: null })), ...oList.map((_, j) => ({ name: `o${j}`, lineage: null })), ...ats.map((_, j) => ({ name: `v${j}`, lineage: null }))],
      [...refs.map(i => P.ref(kcol.get(i))), ...oList.map(o => P.ref(o.col)), ...ats.map(at => sb.list[at].expr)]);
    db.distinct = true;
    const rel = lw.exact(db.render());
    const s = lw.shared(`mapping|${canon(rel, true).key}`, () => rel);
    const n = refs.length, vs = ats.map((_, j) => P.ref(s.cols[n + oList.length + j]));
    return { rel: s, k: refs.map((_, j) => P.ref(s.cols[j])), o: oList.map((o, j) => ({ row: o.row, ref: o.ref, t: o.t, expr: P.ref(s.cols[n + j]) })), v: vs[0], vs };
  }

  // Aggregate x as a column of its group, or null (not fused: computed for each row).
  add(x, scope, blk) {
    const lw = this.lw, S = x.src;
    // MIN or MAX over the distinct values of a scan's column (VALUES, MAX of the visible dates):
    // over the scan's rows, the same values.
    if ((x.fn === 'min' || x.fn === 'max') && S.k === 'distinct' && S.src.k === 'project' && !S.src.keep && S.src.src.k === 'scan'
      && x.arg?.k === 'col' && x.arg.row === x.row) {
      const at = typeof x.arg.ref === 'number' ? x.arg.ref : S.cols.findIndex(c => c.lineage === x.arg.ref);
      const item = S.src.items[at];
      if (item?.expr.k === 'col' && item.expr.row === S.src.row) {
        const y = { ...x, src: S.src.src, row: S.src.row, arg: item.expr };
        const out = this.add(y, scope, blk);
        if (out) lw.fusedIn.set(x, lw.fusedIn.get(y));
        return out;
      }
    }
    if (S.k !== 'scan' || x.fn === 'single') return null;
    const kid = this.keyRow?.id;
    const state = lw.model.state(S.ctx.mods);
    const exp = lw.model.expand(S.table, state);
    // A bind of a column that does not filter the scan (a group's country on a scan of rates) is
    // left out: it reads no row of the scan's. So is one a filter replaces.
    const idle = f => f.kind === 'bind' && (f.implied && S.ctx.filters.includes(f.implied) || !exp.has(f.cols[0].table.name) && !lw.model.reaches(f.cols[0].table, S.table, state));
    const reads = f => ir.freeRows({ k: 'scan', ctx: new Ctx([f]) });
    // An iterator's row (ofRows): a bind of one of the scan's columns to a column of a row around
    // the iterator is a key too (`outer`), its value read where the iterator is. Nothing else
    // may read one.
    const outerBind = f => this.ofRows && f.kind === 'bind' && !f.guard && f.val.k === 'col' && f.val.row && f.val.row !== this.keyRow && !!this.outerRows?.has(f.val.row.id);
    // (A row only a scan's filter reads where it reaches no table of that scan is idle there: the
    // year-to-date dates of an iterator's month, under a group's brand and city.)
    // A table filter that reads rows around the iterator (SAMEPERIODLASTYEAR of the outer group's
    // year, under RANKX over ALL of a column) can be a mapping by their values (outerMapped).
    const outerMapped = f => this.ofRows && f.kind === 'rel' && [...reads(f)].some(id => id !== kid) && [...reads(f)].every(id => id === kid || !!this.outerRows?.has(id));
    for (const id of ir.freeRows(x)) {
      if (id === kid) continue;
      for (const f of S.ctx.filters) if (!outerBind(f) && !idle(f) && !outerMapped(f) && reads(f).has(id) && rowsThatFilter(f, lw.model).has(id)) return null;
    }
    for (const part of [x.arg, ...(x.a ?? []), ...(x.order ?? []).map(o => o.expr)]) {
      if (!part) continue;
      for (const id of ir.freeRows(part)) if (id !== x.row.id) return null;
    }
    const keys = new Set(), rest = [], guards = [], via = [], outer = [];
    for (const f of S.ctx.filters) {
      if (idle(f)) continue;
      if (outerBind(f)) {
        // One that does not filter the scan is left out, as a group's key is; one that reaches
        // it over a relationship that filters back is not fused.
        if (exp.has(f.cols[0].table.name)) outer.push({ col: f.cols[0], val: lw.isolated(() => lw.scalar(f.val, scope, blk)), src: f.val });
        else if (lw.model.reaches(f.cols[0].table, S.table, state)) return null;
        continue;
      }
      if (f.kind === 'bind' && f.val.k === 'col' && f.val.row === this.keyRow) {
        const c = f.cols[0];
        const ref = typeof f.val.ref === 'number' ? f.val.ref : this.keyRow.cols.findIndex(k => k.lineage === f.val.ref);
        if (ref < 0 || !this.active.includes(ref)) return null;
        if (exp.has(c.table.name)) keys.add(ref);
        // A key on a table whose filter reaches the scan over a relationship that filters
        // back (both ways, many-to-many): kept for the pairs below.
        else if (lw.model.reaches(c.table, S.table, state)) via.push({ ref, col: c });
        else continue;
        // A guarded key (a value of the group, when a condition on the group holds): the
        // condition is the group's, read where the group is.
        if (f.guard && !guards.includes(f.guard)) guards.push(f.guard);
        continue;
      }
      rest.push(f);
    }
    // The other filters read no row, or only keys the scan is filtered to: those are its own
    // columns, row by row. A table filter on one column of the scan's that reads keys the scan is
    // not filtered to (time intelligence: the dates of the group's period, its dates a year
    // before) is a mapping of (keys, value) instead, joined to the scan.
    let readsKeys = false;
    const mapped = [];
    for (const f of rest) {
      const free = reads(f), filtering = rowsThatFilter(f, lw.model);
      const outerIds = [...free].filter(id => id !== kid && filtering.has(id));
      if (outerIds.length && !outerMapped(f)) return null;
      // By the outer rows' values only a filter worked out from its own table (a date table's
      // dates a year back, the last date of the group's year): one that aggregates another table
      // for every outer value (FILTER(VALUES(category), [Catalog Sales LY] > 100)) costs more than
      // its subquery for each row.
      if (outerIds.length && !aggregatesOnly(f.src, f.cols[0]?.table)) return null;
      if (!free.size) continue;
      // The keys whose values change the filter's rows: not one only a scan's filter reads that
      // reaches no table of that scan (TOTALYTD's dates under a group's color: the date table's,
      // whatever the color, so the mapping is of the quarter's dates, not each group's).
      const all = [...ir.rowRefs(f, kid)], used = keysThatFilter(f, kid, lw.model);
      // (None of them: the filter is the same for every group, the stores' under catalog sales.)
      const refs = all.filter(i => used.has(i));
      if (!outerIds.length && all.length && !refs.length) continue;
      // (One that reads the group where its keys are not to be found, in a window's current rows
      // under a context of its own: not the scan's columns, the group's.)
      if (free.has(kid) && !all.length) return null;
      if (!outerIds.length && refs.every(i => keys.has(i))) { readsKeys = true; continue; }
      // The column the mapping is on: the filter's one column, or the key of the one table whose
      // columns it holds (FILTER(ALL('Date'), ...): the key says which row).
      // (Columns of one table without its key, an auto-exist pair (class, colour) of the group's: the
      // mapping is of the tuples, the scan's row joined on each of them.)
      const T = f.cols[0]?.table;
      // (Not the scanned table's own columns, a row matched by its identity: the semi-join of its
      // rows, passes/semijoins.js, is that.)
      const c = f.cols.length === 1 ? f.cols[0] : !f.cols.every(y => y.table === T) ? null : T.key && f.cols.includes(T.key) ? T.key : !T.calc && T !== S.table ? [...f.cols] : null;
      const cT = Array.isArray(c) ? c[0]?.table : c?.table;
      if (f.kind !== 'rel' || !c || via.length || !NULL_EMPTY.has(x.fn) || !exp.has(cT.name)
        || refs.some(i => !this.keyCols[i]?.table || !this.active.includes(i))) return null;
      mapped.push({ f, refs, c, outerIds });
    }
    // Keys that reach the scan over a relationship that filters back: the scan is joined to the
    // pairs (key, value of the relationship's column) that the filter context keeps on the keys'
    // table, and grouped by the key. A row of the scan is in a key's group when its column is one
    // of that key's values, as the filter says, once per key.
    let edge = null;
    if (via.length) {
      const X = via[0].col.table;
      if (readsKeys || via.some(v => v.col.table !== X)) return null;
      for (const name of exp.keys()) {
        for (const e of lw.model.inbound(lw.model.table(name), state)) if (e.there.table === X) edge ??= e;
      }
      if (!edge) return null;
      // A table filter on columns of both sides (TechnologyType || State, the key's table reaching
      // the regions both ways) pairs them: the key's pairs below would hold its projection on the
      // key's side only, so each group is computed apart, the pairs kept (conds, jointConds; Power
      // BI: aac or-groups probes).
      const reachX = lw.model.expand(X, state, new Set(exp.keys()));
      if (rest.some(f => f.kind === 'rel' && !f.base && f.cols.some(c => exp.has(c.table.name)) && f.cols.some(c => !exp.has(c.table.name) && reachX.has(c.table.name)))) return null;
      lw.securityTree(edge.here.table, edge.rel, state);
    }
    if (this.mappedOnly && !mapped.length) return null;
    const kept = rest.filter(f => !mapped.some(m => m.f === f));
    const block = lw.isolated(() => lw.scanBlock(S.table, new Ctx(kept, S.ctx.mods), new Map(), null, readsKeys ? [this.keyRow, this.keyCols] : null));
    const keyExpr = new Map();
    if (edge) {
      const m = lw.isolated(() => lw.scanBlock(edge.there.table, new Ctx(rest, S.ctx.mods), new Map(), new Set(exp.keys())));
      m.setOut([...via.map((_, j) => ({ name: `g${j}`, lineage: null })), { name: 'y', lineage: null }], lw.isolated(() => [...via.map(v => m.res.meta(v.col)), m.res.meta(edge.there)]));
      m.distinct = true;
      let pairs = lw.exact(m.render());
      // Across a many-to-many relationship a blank meets a blank (conds): the join is blank-safe.
      const mm = edge.rel.fromCard === 'many' && edge.rel.toCard === 'many';
      if (mm) {
        // The table's blank row's pair too, where the filters keep it: its blank keys meet the rows
        // of a blank value (the blank color's Target rows of no brand).
        const bl = lw.isolated(() => lw.blankRow(edge.there.table, new Ctx(rest, S.ctx.mods), new Map(), bb => {
          bb.setOut([...via.map((_, j) => ({ name: `g${j}`, lineage: null })), { name: 'y', lineage: null }], [...via.map(v => bb.res.meta(v.col)), bb.res.meta(edge.there)]);
          return bb.render();
        }, new Set(exp.keys())));
        if (bl) pairs = P.distinct(P.union([pairs, lw.exact(bl)]));
      }
      const here = lw.isolated(() => block.res.meta(edge.here)), y = P.ref(pairs.cols[via.length]);
      block.late.push({ kind: 'inner', rel: pairs, on: mm ? P.key(here, y) : P.eq(here, y) });
      via.forEach((v, j) => { keys.add(v.ref); keyExpr.set(v.ref, P.ref(pairs.cols[j])); });
    }
    const byOuter = [];
    for (const { f, refs, c, outerIds } of mapped) {
      const m = this.mapping(f, refs, c, state, outerIds);
      if (!m) return null;
      const cs = Array.isArray(c) ? c : [c];
      const here = cs.map(y => lw.isolated(() => block.res.meta(y)));
      const sameRef = (src, o) => src.row.id === o.row.id && (src.ref === o.ref || (typeof src.ref === 'object' && o.row.cols[o.ref]?.lineage === src.ref));
      const joinOuter = [];
      for (const o of m.o) {
        // An outer value the scan is filtered to already (an outer bind of that column): the
        // mapping's is the scan's, joined (as a key of the iterator's row is), not grouped apart.
        const ob = outer.find(x => x.src && sameRef(x.src, o));
        if (ob) joinOuter.push(P.key(o.expr, lw.isolated(() => block.res.meta(ob.col))));
        else byOuter.push({ expr: o.expr, val: lw.isolated(() => lw.scalar({ k: 'col', row: o.row, ref: o.ref, t: o.t }, scope, blk)) });
      }
      // A key the scan is grouped by already is the mapping's too: the same value. One it is
      // not grouped by is the mapping's.
      const on = [...cs.map((y, j) => (mayHoldNull(y) ? P.key(m.vs[j], here[j]) : P.eq(m.vs[j], here[j]))), ...joinOuter];
      for (const [j, i] of refs.entries()) {
        // (A key the scan holds neither as its column nor from a mapping: none to join the
        // mapping on here; the aggregate is not fused (patterns blind20261206x47654918857-0048,
        // LASTDATE's dates by day name under the categories of each day name).)
        if (keys.has(i)) on.push(P.key(m.k[j], keyExpr.get(i) ?? lw.isolated(() => block.res.meta(this.keyCols[i]))));
        else { keys.add(i); keyExpr.set(i, m.k[j]); }
      }
      block.late.push({ kind: 'inner', rel: m.rel, on: P.and(on), mapping: true });
    }
    const keyList = [...keys].sort((a, b) => a - b);
    // A key the scan's row does not reach (a calculated column of Product, a Budget scan mapped to
    // Category by TREATAS): not fused, the aggregate is its own.
    if (keyList.some(i => !keyExpr.has(i) && !lw.isolated(() => block.res.reaches(this.keyCols[i])))) return null;
    const keyExprs = lw.isolated(() => [...keyList.map(i => keyExpr.get(i) ?? block.res.meta(this.keyCols[i])), ...outer.map(o => block.res.meta(o.col)), ...byOuter.map(o => o.expr)]);
    const c = canon(block.body(), true);
    const outerSig = [...outer.map(o => `${o.col.table.name}.${o.col.name}=${text(o.val, new Map())}`), ...byOuter.map(o => `~${text(o.val, new Map())}`)].join(',');
    const sig = `${S.table.name}|${state.key}|${keyList.join(',')}|${outerSig}|${keyExprs.map(e => text(e, c.ids)).join(',')}|${c.key}`;
    const keyed = keyList.length > 0, nullEmpty = NULL_EMPTY.has(x.fn);
    // A group whose aggregates differ in their conditions has the rows of any of them: an
    // aggregate that is not blank over no rows does not join it.
    // A group an aggregate under other conditions joined (its scan keeps fewer rows' conditions,
    // the others a CASE WHEN in each argument's) takes only aggregates a CASE's NULL leaves as they
    // are: not DISTINCTCOUNT, which counts a blank (a row the CASE drops) as a value.
    let g = this.groups.find(y => y.sig === sig && !(y.mixed && !nullEmpty) && !(y.conditional && !MERGES.has(x.fn))), conds = null;
    if (!g && !readsKeys && !edge && !outer.length && !byOuter.length && !mapped.length && MERGES.has(x.fn) && (!keyed || nullEmpty)) {
      // An aggregate over another scan of the same tables by the same keys is that scan's, over
      // the rows its own conditions on the joined tables keep: one scan for both, its conditions
      // the group's or its own (CASE WHEN in its argument). With no keys there is one row each; by
      // keys, the group has the rows of either, and an aggregate is blank for a key its own
      // conditions keep no row of, as its own group would have no row for it: so only aggregates
      // blank over no rows.
      const into = `${S.table.name}|${state.key}|${keyList.join(',')}`;
      for (const y of this.groups) {
        if (y.merge !== into || (keyed && !y.nullEmpty) || y.aggs.some(a => !MERGES.has(a.fn))) continue;
        const c = this.condsOn(y, S, rest);
        if (!c) continue;
        g = y;
        conds = c;
        const differ = c.length !== g.block.where.length || c.some(x2 => !g.block.where.includes(x2));
        if (differ) g.conditional = true;
        if (keyed && differ) g.mixed = true;
        break;
      }
    }
    if (!g) {
      const plain = !edge && !readsKeys && !mapped.length;
      g = { sig, block, table: S.table, keys: keyList, keyExprs, outer: [...outer.map(o => o.val), ...byOuter.map(o => o.val)], aggs: [], plain, nullEmpty: true, merge: plain ? `${S.table.name}|${state.key}|${keyList.join(',')}` : null };
      this.groups.push(g);
    }
    if (!nullEmpty) g.nullEmpty = false;
    conds ??= [...g.block.where];
    // A group with an aggregate whose scan lacks one of the filters that decide the combinations
    // of the keys can hold keys that are not one of them; so does a mapping's (every value of the
    // key columns).
    if (!this.domain.every(d => S.ctx.filters.includes(d)) || mapped.length) g.outside = true;
    lw.fusedIn.set(x, g);
    const parts = lw.isolated(() => lw.aggParts(x, withRow(new Map(), x.row, g.block.res), g.block));
    const M = new Map(); M.deep = true; const T = e => (e ? text(e, M) : '');
    const e = parts.extra ?? {};
    const key = [parts.fn, T(parts.arg), e.t, e.exact, e.text, T(e.delim), T(e.k), (e.order ?? []).map(o => `${T(o.expr)} ${o.desc}`).join(','), conds.map(T).sort().join(' AND ')].join('|');
    let a = g.aggs.find(y => y.key === key);
    if (!a) {
      a = { key, col: P.newCol(x.fn, x.t), fn: parts.fn, arg: parts.arg, extra: parts.extra, conds };
      g.aggs.push(a);
    }
    const v = P.ref(a.col);
    if (!guards.length) return v;
    const test = P.and(guards.map(gd => lw.scalar(gd, scope, blk)));
    const zero = x.fn === 'count0' || x.fn === 'dcount0';
    return when([[test, v]], zero ? ir.lit(0, x.t) : ir.lit(null, x.t), x.t);
  }

  // The groups joined to the level's block kb (a key's value there: keyOf(i)).
  // Group g's grouping: { by its keys (g0, ...), its aggregates }.
  // The scan keeps the conditions every aggregate has; an aggregate's others are a CASE WHEN in
  // its argument (COUNTROWS a count of CASE WHEN q THEN 1).
  relOf(g) {
    if (!this.scansShared) { this.scansShared = true; this.shareScans(); }
    if (!g.rel) g.rel = this.rollUp(g) ?? this.relOf1(g);
    this.finer(g);
    return g.rel;
  }

  // A group is read off another level's (a subtotal's sums off the detail's groups, the total's
  // off either): the same table under the same conditions, grouped by keys that are some of the
  // other's, its aggregates the other's sums, counts, minima and maxima, added up again. The
  // other's grouping is then read twice, one definition (passes/share.js): one scan of the
  // table for the levels of a SUMMARIZECOLUMNS where each level was one.
  rollUp(h) {
    const R = this.rolled(h);
    if (!R) return null;
    for (const g of this.lw.finerGroups ?? []) {
      const G = this.rolled(g);
      if (!G || G.table !== R.table || G.conds !== R.conds || free(g.rel).size) continue;
      const ki = R.keys.map(k => G.keys.indexOf(k));
      const ai = R.aggs.map(a => G.aggs.indexOf(a));
      if (ki.some(i => i < 0) || ai.some(i => i < 0) || R.keys.length >= G.keys.length) continue;
      const OVER = { sum: 'sum', min: 'min', max: 'max', count: 'sum', countrows: 'sum' };
      const rel = this.lw.shared(g, () => clone(g.rel).rel);
      const n = g.keyExprs.length;
      return P.aggregate(rel, ki.map((i, j) => ({ name: `g${j}`, expr: P.ref(rel.cols[i]) })),
        h.aggs.map((a, j) => ({ col: a.col, fn: OVER[a.fn], arg: P.ref(rel.cols[n + ai[j]]), extra: { ...a.extra, t: a.col.t } })));
    }
    return null;
  }

  // Group g as rollUp compares it, or null: its table, its conditions, its keys and its aggregates
  // as text, a column named by its model column and the joins that reach it (two joins to one
  // table are two names).
  rolled(g) {
    if (g.rolledAs !== undefined) return g.rolledAs;
    const OVER = new Set(['sum', 'min', 'max', 'count', 'countrows']);
    const b = g.block;
    const ok = b.from?.k === 'scan' && !b.applies.length && !b.late.length && !b.distinct && !b.qualify && !g.outer.length
      && b.joins.every(j => !free(j.rel).size) && g.keyExprs.every(e => e.k === 'ref')
      && g.aggs.every(a => OVER.has(a.fn) && !a.extra?.exact && !a.extra?.k && !a.extra?.delim && !a.extra?.order?.length);
    if (!ok) return (g.rolledAs = null);
    const names = new Map();
    names.deep = true;
    for (const c of b.from.cols) names.set(c, `F.${c.lineage?.name ?? c.name}`);
    for (const j of b.joins) {
      const own = canon(j.rel);
      const at = new Map(own.ids);
      at.deep = true;
      for (const c of scalarReads(j.on).cols) if (!own.ids.has(c)) { if (!names.has(c)) return (g.rolledAs = null); at.set(c, names.get(c)); }
      const jn = `${own.key}|${j.kind}|${text(j.on, at)}`;
      own.cols.forEach((c, i) => names.set(c, `J(${jn})#${i}`));
    }
    const T = e => text(e, names);
    if (g.keyExprs.some(e => !names.has(e.col))) return (g.rolledAs = null);
    const common = b.where.filter(c => g.aggs.every(a => a.conds.includes(c)));
    const commonSet = new Set(common);
    return (g.rolledAs = {
      table: g.sig.split('|').slice(0, 2).join('|'),
      conds: common.map(T).sort().join(' AND '),
      keys: g.keyExprs.map(T),
      aggs: g.aggs.map(a => {
        const ownC = a.conds.filter(c => !commonSet.has(c)).map(T).sort().join(' AND ');
        return `${a.fn}|${a.arg ? T(a.arg) : ''}|${JSON.stringify(a.extra ?? {})}|${ownC}`;
      }),
    });
  }

  // A group another level can read off (rollUp): its grouping is built, and reads no row around it.
  finer(g) {
    if (!this.rolled(g) || free(g.rel).size) return;
    const list = (this.lw.finerGroups ??= []);
    if (!list.includes(g)) list.push(g);
  }

  relOf1(g) {
    const common = g.block.where.filter(c => g.aggs.every(a => a.conds.includes(c)));
    const owns = g.aggs.map(a => a.conds.filter(c => !common.includes(c)));
    g.block.where = common;
    const aggs = g.aggs.map((a, i) => {
      if (!owns[i].length) return { col: a.col, fn: a.fn, arg: a.arg, extra: a.extra };
      const q = P.and(owns[i]);
      if (a.fn === 'countrows') return { col: a.col, fn: 'count', arg: when([[q, ir.lit(1, 'int')]], ir.lit(null, 'int'), 'int'), extra: { t: 'int' } };
      return { col: a.col, fn: a.fn, arg: when([[q, a.arg]], ir.lit(null, a.arg.t), a.arg.t), extra: a.extra };
    });
    const below = this.belowJoins(g, owns);
    if (!below) this.semis(g);
    g.rel = below ?? (owns.some(o => o.length) ? null : this.belowMappings(g, aggs)) ?? P.aggregate(g.block.body(), g.keyExprs.map((e, j) => ({ name: `g${j}`, expr: e })), aggs);
    return g.rel;
  }

  // Groups of one table's rows that differ only in a mapping (the dates of the period a year back,
  // the year to date) or in conditions on tables joined to its one side: one grouping of the scan's
  // rows for all of them (a definition), by the columns their keys, mappings and own conditions
  // read, and each group read off it: joined to its mapping, its own conditions, grouped again
  // (sums of sums, the minimum of minima, counts added up). One scan of the table where each group
  // was a scan of its own. The shared grouping is by the keys every group has, and by columns of a
  // joined table that one of them names a row of (a date: its quarter and year are no more groups
  // than its dates), never more. Its rows are those some group keeps: the scan's conditions every
  // group has, and a key of a joined table one of the rows each group keeps (the union of their
  // dates).
  shareScans() {
    const OVER = { sum: 'sum', min: 'min', max: 'max', count: 'sum', countrows: 'sum' };
    const lw = this.lw;
    const fit = g => {
      const b = g.block;
      return !g.rel && b.from?.k === 'scan' && !b.applies.length && !b.distinct && !b.qualify && !g.outer.length
        && b.joins.every(j => j.kind === 'left' && !free(j.rel).size)
        && b.late.every(j => j.mapping && j.kind === 'inner' && !free(j.rel).size)
        && g.aggs.every(a => OVER[a.fn] && !a.extra?.exact && !a.extra?.k && !a.extra?.delim && !a.extra?.order?.length
          && a.conds.length === b.where.length && a.conds.every(c => b.where.includes(c)));
    };
    const parts = new Map();
    for (const g of this.groups) {
      if (!fit(g)) continue;
      const k = g.sig.split('|').slice(0, 2).join('|');
      if (!parts.has(k)) parts.set(k, []);
      parts.get(k).push(g);
    }
    for (const G of parts.values()) if (G.length > 1) this.shareScan(G, OVER);
  }

  shareScan(G, OVER) {
    const lw = this.lw;
    const unique = c => !!c.lineage && (c.lineage.unique || c.lineage.table?.key === c.lineage);
    const { rel: from } = clone(G[0].block.from);
    const base = new Set(from.cols);
    const joins = [], joinOf = new Map(), ownerOf = new Map();
    // Each group's columns as the shared scan's (its own joins as the shared ones: the same table
    // joined the same way is one join).
    const M = G.map(g => {
      const m = new Map();
      for (const c of g.block.from.cols) {
        const to = from.cols.find(x => x.lineage === c.lineage);
        if (!to) return null;
        m.set(c, to);
      }
      for (const j of g.block.joins) {
        const own = canon(j.rel);
        const ids = new Map(own.ids);
        for (const c of scalarReads(j.on).cols) {
          if (own.ids.has(c)) continue;
          if (!m.has(c)) return null;
          ids.set(c, `B${m.get(c).id}`);
        }
        const sig = `${own.key}|${j.kind}|${text(j.on, ids)}`;
        let e = joinOf.get(sig);
        if (!e) {
          const { rel, map } = clone(j.rel);
          const on = subst(subst(j.on, map), m);
          e = { kind: j.kind, rel, on, cols: canon(rel).cols };
          joins.push(e);
          joinOf.set(sig, e);
          for (const c of rel.cols) ownerOf.set(c, e);
        }
        own.cols.forEach((c, i) => m.set(c, e.cols[i]));
      }
      return m;
    });
    if (M.some(m => !m)) return;
    // An expression of group i as the shared scan's, or null when it reads what is not (the level's
    // keys, a row around it). A mapping's columns stay its own.
    const tx = (i, e) => {
      const late = new Set(G[i].block.late.flatMap(j => j.rel.cols));
      if ([...scalarReads(e).cols].some(c => !M[i].has(c) && !late.has(c))) return null;
      return subst(e, M[i]);
    };
    const T = e => text(e, new Map());
    const conds = G.map((g, i) => g.block.where.map(c => tx(i, c)));
    if (conds.some(cs => cs.some(c => !c))) return;
    const common = conds[0].filter(c => conds.every(cs => cs.some(d => T(d) === T(c))));
    const own = conds.map(cs => cs.filter(c => !common.some(d => T(d) === T(c))));
    const keyExprs = G.map((g, i) => g.keyExprs.map(e => tx(i, e)));
    const ons = G.map((g, i) => g.block.late.map(j => tx(i, j.on)));
    const args = G.map((g, i) => g.aggs.map(a => (a.arg ? tx(i, a.arg) : null)));
    if ([...keyExprs, ...ons].some(es => es.some(e => !e)) || G.some((g, i) => g.aggs.some((a, k) => a.arg && !args[i][k]))) return;
    const mine = c => base.has(c) || ownerOf.has(c);
    const readsOf = es => new Set(es.flatMap(e => [...scalarReads(e).cols].filter(mine)));
    // The keys: every group's, then the columns of a joined table one group names a row of.
    const keysOf = G.map((g, i) => readsOf(keyExprs[i]));
    const everyone = [...keysOf[0]].filter(c => keysOf.every(s => s.has(c)));
    const all = new Set([...keysOf.flatMap(s => [...s]), ...G.flatMap((g, i) => [...readsOf([...ons[i], ...own[i]])])]);
    const extra = [...all].filter(c => !everyone.includes(c));
    const named = new Set(extra.filter(c => ownerOf.has(c) && unique(c)).map(c => ownerOf.get(c)));
    if (extra.some(c => !ownerOf.has(c) || !named.has(ownerOf.get(c)))) return;
    if (own.some(cs => cs.some(c => scalarReads(c).query))) return;
    // Its rows: the conditions all have, as semi-joins too (the keys of a joined table they keep),
    // and, on a key of the scan's own that every group keeps only some of, the union of those.
    const semis = [];
    const covered = new Set();
    for (const c of common) {
      const s = keptOf(lw, joins, base, c);
      if (s) { semis.push(s); covered.add(s.on.a[0].col); }
    }
    const per = G.map((g, i) => {
      const out = new Map();
      const gbase = new Set(g.block.from.cols);
      const add = s => { if (!s) return; const fk = M[i].get(s.on.a[0].col); if (fk && !covered.has(fk) && !out.has(fk)) out.set(fk, s); };
      for (const j of g.block.late) add(memberOf(lw, g.block.joins, gbase, j.rel, j.on));
      for (const c of g.block.where) add(keptOf(lw, g.block.joins, gbase, c));
      return out;
    });
    for (const fk of per[0].keys()) {
      if (!per.every(p => p.has(fk))) continue;
      const rels = per.map(p => p.get(fk).rel);
      const u = P.distinct(P.union(rels.map(r => P.project(r, [{ name: r.cols[0].name, expr: P.ref(r.cols[0]), t: r.cols[0].t }]))));
      semis.push({ kind: 'inner', rel: u, on: P.eq(P.ref(fk), P.ref(u.cols[0])) });
    }
    let r = from;
    for (const j of [...semis, ...joins]) r = P.join(j.kind, r, j.rel, j.on);
    if (common.length) r = P.select(r, P.and(common));
    const keys = [...all];
    const aggs = [], at = G.map(() => []);
    G.forEach((g, i) => g.aggs.forEach((a, k) => {
      const sig = `${a.fn}|${args[i][k] ? T(args[i][k]) : ''}|${JSON.stringify(a.extra ?? {})}`;
      let n = aggs.findIndex(x => x.sig === sig);
      if (n < 0) { n = aggs.length; aggs.push({ sig, name: a.col.name, t: a.col.t, fn: a.fn, arg: args[i][k], extra: a.extra }); }
      at[i][k] = n;
    }));
    const B = P.aggregate(r, keys.map(c => ({ name: c.name, expr: P.ref(c), lineage: c.lineage })), aggs);
    const key = `scan|${canon(B, true).key}`;
    G.forEach((g, i) => {
      const s = lw.shared(key, () => B);
      const sm = new Map(keys.map((c, k) => [c, s.cols[k]]));
      let x = s;
      g.block.late.forEach((j, k) => { x = P.join(j.kind, x, j.rel, subst(ons[i][k], sm)); });
      if (own[i].length) x = P.select(x, P.and(own[i].map(c => subst(c, sm))));
      g.rel = P.aggregate(x, keyExprs[i].map((e, j) => ({ name: `g${j}`, expr: subst(e, sm) })),
        g.aggs.map((a, k) => ({ col: a.col, fn: OVER[a.fn], arg: P.ref(s.cols[keys.length + at[i][k]]), extra: { ...a.extra, t: a.col.t } })));
    });
  }

  // The semi-joins of group g's scan (joins to the keys of a table joined to its one side that its
  // filter tables, mappings and conditions on that table keep), first among its joins.
  semis(g) {
    // An inner join to a filter table or a mapping that reads, of the scan's rows, only a table
    // joined to its one side (the item's class and colour): the scan's key one of that table's
    // rows the join keeps, a semi-join on the scan, so its other rows are not joined first.
    if (g.block.from?.k === 'scan') {
      const base = new Set(g.block.from.cols);
      const semis = [];
      for (const j of [...g.block.joins, ...g.block.late]) {
        if (j.kind !== 'inner' || !j.on || free(j.rel).size) continue;
        const m = memberOf(this.lw, g.block.joins, base, j.rel, j.on);
        if (m) semis.push(m);
      }
      // (A condition on that table's columns alone that a blank fails, too: an auto-exist EXISTS.)
      for (const c of g.block.where) {
        const m = keptOf(this.lw, g.block.joins, base, c);
        if (m) semis.push(m);
      }
      g.block.joins.unshift(...semis);
    }
  }

  // Group g's grouping with its rows aggregated before the mappings that repeat them (a mapping
  // of the group's class and colour to the outer groups that hold them: each sale once for each
  // of those), or null: grouped first by the columns the keys and those joins read, then joined
  // and grouped again (sums of sums, the minimum of minima, counts added up). A mapping joined
  // on a column that names one row of its table (a date: one or two outer months each) is joined
  // first: grouping by it would group little.
  belowMappings(g, aggs) {
    const OVER = { sum: 'sum', min: 'min', max: 'max', count: 'sum', countrows: 'sum' };
    const b = g.block;
    if (b.from?.k !== 'scan' || b.applies.length || b.distinct || b.qualify) return null;
    if (!aggs.every(a => OVER[a.fn] && !a.extra?.k && !a.extra?.delim && !a.extra?.order?.length)) return null;
    const unique = c => !!c.lineage && (c.lineage.unique || c.lineage.table?.key === c.lineage);
    const fanout = j => j.mapping && !free(j.rel).size && !this.fanoutBelow(j, unique);
    const above = b.late.filter(fanout);
    if (!above.length) return null;
    const mine = new Set(above.flatMap(j => j.rel.cols));
    const readsAbove = e => [...scalarReads(e).cols].some(c => mine.has(c));
    // (A join left below that reads a mapping kept above, a second mapping on the key the first
    // gives (LASTDATE's dates by day name under the categories of each day name: patterns
    // blind20261206x47654918857-0048): not grouped below them.)
    if (b.late.some(j => !above.includes(j) && readsAbove(j.on))) return null;
    let r = b.from;
    for (const j of b.joins) r = P.join(j.kind, r, j.rel, j.on);
    for (const j of b.late) if (!above.includes(j)) r = P.join(j.kind, r, j.rel, j.on);
    const before = b.where.filter(c => !readsAbove(c)), after = b.where.filter(readsAbove);
    if (before.length) r = P.select(r, P.and(before));
    const fcols = new Set(r.cols);
    if (aggs.some(a => a.arg && [...scalarReads(a.arg).cols].some(c => !fcols.has(c)))) return null;
    const exprs = [...g.keyExprs, ...above.map(j => j.on), ...after];
    if (exprs.some(e => [...scalarReads(e).cols].some(c => !fcols.has(c) && !mine.has(c)))) return null;
    const cols = [...new Set(exprs.flatMap(e => [...scalarReads(e).cols].filter(c => fcols.has(c))))];
    const inner = P.aggregate(r, cols.map(c => ({ name: c.name, expr: P.ref(c), lineage: c.lineage })),
      aggs.map(a => ({ name: a.col.name, t: a.col.t, fn: a.fn, arg: a.arg, extra: a.extra })));
    const map = new Map(cols.map((c, i) => [c, inner.keys[i].col]));
    let r2 = inner;
    for (const j of above) r2 = P.join(j.kind, r2, j.rel, subst(j.on, map));
    if (after.length) r2 = P.select(r2, P.and(after.map(c => subst(c, map))));
    return P.aggregate(r2, g.keyExprs.map((e, j) => ({ name: `g${j}`, expr: subst(e, map) })),
      aggs.map((a, i) => ({ col: a.col, fn: OVER[a.fn], arg: P.ref(inner.aggs[i].col), extra: { ...a.extra, t: a.col.t } })));
  }

  // Whether a mapping's join reads, of the rows it is joined to, a column that names one row of
  // its table (it is joined before the rows are grouped).
  fanoutBelow(j, unique) {
    const mine = new Set(j.rel.cols);
    return [...scalarReads(j.on).cols].some(c => !mine.has(c) && unique(c));
  }

  // The conditions of a scan of S's table under filters `rest`, written on the rows of group h
  // (joining to h's scan what they need), when they differ from h's only on the tables it joins:
  // the scan's own conditions are h's (what lets the engine skip its rows). Else null, and h as
  // it was.
  condsOn(h, S, rest) {
    const lw = this.lw, b = h.block, res = b.res;
    if (b.from?.k !== 'scan') return null;
    const joins = b.joins.length, applies = b.applies.length, joinRel = new Map(res.joinRel), joinKey = new Map(res.joinKey);
    const undo = () => { b.joins.length = joins; b.applies.length = applies; res.joinRel = joinRel; res.joinKey = joinKey; return null; };
    let conds;
    try {
      conds = lw.isolated(() => [...lw.conds(S.table, new Ctx(rest, S.ctx.mods), res, new Map()), ...lw.securityConds(S.table, res, new Map())]);
    } catch (err) { if (err.code === 'SEMANTIC') return undo(); throw err; }
    const made = new Set([...b.from.cols, ...[...b.joins, ...b.applies, ...b.late].flatMap(j => j.rel.cols), ...b.where.flatMap(c => [...scalarReads(c).cols])]);
    const isMemberSemi = c => conjuncts(c).every(t => !existsOf(t).length
      || (t.k === 'exists' && t.member && [...free(t.rel)].every(col => made.has(col))));
    if (b.applies.length > applies || conds.some(c => !isMemberSemi(c) && (h.keys.length ? existsOf(c).some(r => free(r).size > 0) : scalarReads(c).query))) return undo();
    // A condition that reads a column the block neither makes nor reads already (a VAR's value
    // made in the aggregate's own block, computed once and shared, aac's [Capacity factor]
    // beside [Capture price]): not this block's to test.
    if (conds.some(c => [...scalarReads(c).cols].some(x => !made.has(x)))) return undo();
    const ids = canon(b.body(), true).ids; ids.deep = true; const T = c => text(c, ids);
    const theirs = new Map(b.where.map(c => [T(c), c]));
    const out = [...new Map(conds.map(c => [T(c), theirs.get(T(c)) ?? c])).values()];
    // If the incoming aggregate uses a correlated member semi-join (e.g. PY Sales / DATESBETWEEN)
    // and would drop an existing selective WHERE condition from h (e.g. SQLBI 25 Year IN (2019,2020)
    // or SQLBI 41 H1 DATESBETWEEN), do not fuse: fusing would turn two selective scans into a full
    // unpruned scan of the fact table. (SQLBI 16 has empty b.where, so it still fuses into 1 scan.)
    if (out.some(c => existsOf(c).some(r => free(r).size > 0)) && !b.where.every(c => out.includes(c))) return undo();
    const base = new Set(b.from.cols);
    const ownOnly = cs => cs.filter(c => [...scalarReads(c).cols].every(x => base.has(x))).map(T).sort().join(' AND ');
    // If h already scans the full base table (no base-only WHERE), merging a filtered aggregate
    // via CASE WHEN loses no row-skipping and eliminates an entire redundant fact scan (e.g. SQLBI 16).
    const hOwn = ownOnly(b.where);
    if (hOwn && ownOnly(out) !== hOwn) return undo();
    return out;
  }

  // The groups joined to the level's block kb (a key's value there: keyOf(i)). Those in `from`
  // (the level's keys come from them) are definitions, read there too. `direct` is a single
  // driving group already used as kb.from (its keys and aggregates are columns of kb.from).
  finish(kb, keyOf, from = [], direct = null) {
    for (const g of this.groups) {
      if (g === direct) continue;
      // (A group another level may read off is read as a definition too: read once, it is written
      // in place again, passes/inline.js.)
      if (from.includes(g) || (g.keys.length && this.rolled(g) && !free(this.relOf(g)).size)) {
        // The columns of the grouping are its aggregates': each read of the definition reads them.
        const rd = this.lw.shared(g, () => clone(this.relOf(g)).rel);
        const n = g.keys.length;
        kb.joins.push({ kind: 'left', rel: P.projectAs(rd, [...rd.cols.slice(0, n).map(c => ({ col: P.newCol(c.name, c.t), expr: P.ref(c) })), ...g.aggs.map((a, i) => ({ col: a.col, expr: P.ref(rd.cols[n + i]) }))]),
          on: null });
        const j = kb.joins.at(-1);
        j.on = P.and(g.keys.map((ki, i) => P.key(P.ref(j.rel.cols[i]), keyOf(ki))));
        continue;
      }
      const rel = this.relOf(g);
      if (!g.keys.length) kb.joins.push({ kind: 'cross', rel, on: null });
      else kb.joins.push({ kind: 'left', rel, on: P.and(g.keys.map((ki, j) => P.key(P.ref(rel.cols[j]), keyOf(ki)))) });
    }
  }

  // A single driving group used directly as the level's source: its GROUP BY keys are already
  // distinct, avoiding a CTE materialization, DISTINCT, and self-join.
  directFrom(g, keyCol) {
    const src = this.rolled(g) && !free(this.relOf(g)).size ? this.lw.shared(g, () => clone(this.relOf(g)).rel) : this.relOf(g);
    const n = g.keys.length;
    return P.projectAs(src, [
      ...this.active.map(ki => ({ col: keyCol.get(ki), expr: P.ref(src.cols[g.keys.indexOf(ki)]) })),
      ...g.aggs.map((a, i) => ({ col: a.col, expr: P.ref(src.cols[n + i]) })),
    ]);
  }

  // The level's keys from groups gs (each by every active key): each group's keys, all of them
  // once. A group of the fact's rows whose key a dimension lacks is one (its columns blank: the
  // fact's join to the dimension is outer), Power BI's blank row, read off the grouping, no other
  // scan.
  keysOf(gs) {
    const lw = this.lw;
    const parts = gs.map(g => {
      const rd = lw.shared(g, () => clone(this.relOf(g)).rel);
      return P.project(rd, this.active.map(ki => ({ name: this.keyCols[ki].name, expr: P.ref(rd.cols[g.keys.indexOf(ki)]), lineage: this.keyCols[ki] })));
    });
    return P.distinct(parts.length === 1 ? parts[0] : P.union(parts));
  }
}

// Group g's grouping with its scan's rows aggregated before the joins, or null
// (belowJoins): the scan grouped by the columns of its own the keys and the joins read, those
// groups joined to the other tables, and aggregated again by the keys. An engine that joins every
// row before a GROUP BY above the join cannot know the other side's key is unique; the model can.
// Only for sums, counts, mins and maxes of the scan's own columns, under conditions on its own
// columns or on the joined tables alone, over joins to the one side of its expanded table (each
// row meets at most one row of each, so it is counted once).
Fusion.prototype.belowJoins = function belowJoins(g, owns = g.aggs.map(() => [])) {
  const OVER = { sum: 'sum', min: 'min', max: 'max', count: 'sum', countrows: 'sum' };
  const b = g.block;
  if (!g.plain || b.from?.k !== 'scan' || !g.keyExprs.length || !b.joins.length || b.applies.length) return null;
  if (!b.joins.every(j => j.kind === 'left')) return null;
  const base = new Set(b.from.cols);
  const joined = new Set(b.joins.flatMap(j => j.rel.cols));
  const R = e => scalarReads(e);
  if ([...g.keyExprs, ...b.joins.map(j => j.on)].some(e => R(e).query) || b.where.some(e => [...R(e).cols].some(c => !base.has(c) && !joined.has(c)))) return null;
  if (!g.aggs.every(a => OVER[a.fn] && !a.extra?.exact && !a.extra?.k && !a.extra?.delim && !a.extra?.order?.length && (!a.arg || [...R(a.arg).cols].every(c => base.has(c))))) return null;
  const readsJoined = e => [...R(e).cols].some(c => joined.has(c)), readsBase = e => [...R(e).cols].some(c => base.has(c));
  if (b.where.some(c => readsJoined(c) && readsBase(c))) return null;
  // Per-aggregate conditions that read only joined one-side columns are constant per inner key group,
  // so sum/min/max can filter the pre-aggregated group value in the outer aggregate.
  if (owns.some((o, i) => o.length && (!['sum', 'min', 'max'].includes(g.aggs[i].fn) || o.some(c => readsBase(c) || [...R(c).cols].some(x => !joined.has(x)))))) return null;
  let after = b.where.filter(readsJoined);
  const before = b.where.filter(c => !readsJoined(c));
  // A condition on a table joined to the scan's own column by one equality keeps only the rows
  // whose column it keeps: the inner grouping has it too, as a semi-join, so the engine skips the
  // rows no group would keep. Only a condition a blank fails (a row that meets no row of the
  // table meets a blank, which the outer condition drops too). When the joined key is on the one
  // side (at most one row per key), the semi-join is exact and the outer condition is dropped,
  // allowing unreferenced filter-only joins (and their FKs from the inner GROUP BY) to be pruned.
  const dropped = new Set();
  for (const j of b.joins) {
    const on = j.on;
    if (on?.k !== 'pop' || on.op !== 'eq') continue;
    const [to, fk] = on.a;
    if (to.k !== 'ref' || fk.k !== 'ref' || !j.rel.cols.includes(to.col) || !base.has(fk.col)) continue;
    const own = new Set(j.rel.cols);
    const cs = after.filter(c => [...R(c).cols].every(x => own.has(x)) && blankFails(c));
    if (!cs.length) continue;
    const { rel, map: m } = clone(j.rel);
    // A membership: the scan's column one of the table's kept (written IN).
    before.push({ ...P.exists(P.select(rel, P.and([...cs.map(c => subst(c, m)), P.eq(P.ref(m.get(to.col)), fk)]))), member: true });
    if (this.lw.oneSideOf(to.col, fk.col)) for (const c of cs) dropped.add(c);
  }
  if (dropped.size) after = after.filter(c => !dropped.has(c));
  // Keep only joins still referenced by the grouping keys, remaining outer predicates, or other kept joins.
  const ownConds = owns.flat();
  const keptJoins = b.joins.slice();
  for (let changed = true; changed;) {
    changed = false;
    for (let i = keptJoins.length - 1; i >= 0; i--) {
      const otherUsed = new Set([...g.keyExprs, ...after, ...ownConds, ...keptJoins.filter((_, k) => k !== i).map(x => x.on)].flatMap(e => [...R(e).cols]));
      if (keptJoins[i].rel.cols.every(c => !otherUsed.has(c))) { keptJoins.splice(i, 1); changed = true; }
    }
  }
  if (!keptJoins.length) {
    if (ownConds.length) return null;
    return P.aggregate(before.length ? P.select(b.from, P.and(before)) : b.from, g.keyExprs.map((e, j) => ({ name: `g${j}`, expr: e })),
      g.aggs.map(a => ({ col: a.col, fn: a.fn, arg: a.arg, extra: a.extra })));
  }
  const cols = [...new Set([...g.keyExprs, ...keptJoins.map(j => j.on)].flatMap(e => [...R(e).cols].filter(c => base.has(c))))];
  if (!cols.length) return null;
  // When tableRows cardinality hints are provided, skip fact pre-aggregation if the inner GROUP BY
  // grain is near the fact table's row count (pre-grouping barely collapses rows and adds hash cost).
  if (typeof this.lw.options.tableRows === 'function') {
    const factRows = this.lw.options.tableRows(b.from.table);
    if (typeof factRows === 'number' && factRows > 0) {
      if (cols.some(c => c.lineage && (c.lineage.unique || b.from.table.key === c.lineage))) return null;
      const fkTables = new Set();
      for (const c of cols) {
        const j = keptJoins.find(x => x.on?.k === 'pop' && x.on.op === 'eq' && x.on.a.some(a => a.k === 'ref' && a.col === c));
        if (j?.rel.k === 'scan') fkTables.add(j.rel.table);
      }
      if (fkTables.size) {
        let est = 1, known = 0;
        for (const tb of fkTables) {
          const n = this.lw.options.tableRows(tb);
          if (typeof n === 'number' && n > 0) { est *= n; known++; }
        }
        if (known > 0 && est >= 0.25 * factRows) return null;
      }
    }
  } else if (cols.length >= 3) {
    // Without tableRows hints, pre-aggregating by >= 3 foreign keys (e.g. OrderDate x CustomerKey x ProductKey
    // in SQLBI 16) approaches full fact-table grain and wastes hash-aggregation memory/time.
    return null;
  }
  // Share identical inner aggregates across fused measures (e.g. filtered and unfiltered SUM(amt))
  // so the inner pre-aggregation matches single-measure groups for CTE sharing.
  const baseNames = new Map(b.from.cols.map((c, i) => [c, `b#${i}`]));
  const innerSpecs = [], innerIdx = [], specByKey = new Map();
  for (const a of g.aggs) {
    const k = `${a.fn}|${a.arg ? text(a.arg, baseNames) : ''}|${JSON.stringify(a.extra ?? {})}`;
    let idx = specByKey.get(k);
    if (idx === undefined) {
      idx = innerSpecs.length;
      specByKey.set(k, idx);
      innerSpecs.push({ name: a.col.name, t: a.col.t, fn: a.fn, arg: a.arg, extra: a.extra });
    }
    innerIdx.push(idx);
  }
  const inner = P.aggregate(before.length ? P.select(b.from, P.and(before)) : b.from, cols.map(c => ({ name: c.name, expr: P.ref(c), lineage: c.lineage })), innerSpecs);
  const map = new Map(cols.map((c, i) => [c, inner.keys[i].col]));
  let r = inner;
  for (const j of keptJoins) r = P.join(j.kind, r, j.rel, subst(j.on, map));
  if (after.length) r = P.select(r, P.and(after));
  return P.aggregate(r, g.keyExprs.map((e, j) => ({ name: `g${j}`, expr: subst(e, map) })),
    g.aggs.map((a, i) => {
      const ref = P.ref(inner.aggs[innerIdx[i]].col);
      const arg = owns[i].length ? when([[subst(P.and(owns[i]), map), ref]], ir.lit(null, a.col.t), a.col.t) : ref;
      return { col: a.col, fn: OVER[a.fn], arg, extra: { ...a.extra, t: a.col.t } };
    }));
};

// Whether a condition fails for a blank in what it reads: comparisons and lists of values, and
// ANDs of them (no OR, NOT, IS NULL, COALESCE or CASE, which can hold of a blank).
// A DAX = of a column and a constant (an op, DAX's blank rules) fails for a blank too unless the
// constant is one a blank equals (BLANK, 0, "", FALSE): Product[Color] = "Red", not = 0.
// A membership (EXISTS of rows one of whose columns = the column, SQL's =: the dates of a
// DATESBETWEEN) fails for a blank too: NULL = matches nothing.
// So does a match by ≡ to a column of rows that is never blank (a filter table of classes, its
// blank row's arm kept only when a blank is one of the classes: TREATAS, FILTER(VALUES(…), … IN …)).
function blankFails(x) {
  if (x.k === 'ref' || x.k === 'lit') return true;
  if (x.k === 'exists') {
    const fr = free(x.rel);
    if (x.rel.k !== 'select') return false;
    return conjuncts(x.rel.pred).some(c => {
      if (c.k === 'pop' && c.op === 'eq') return c.a.some(y => y.k === 'ref' && fr.has(y.col));
      if (!((c.k === 'op' && c.op === 'eqs') || (c.k === 'pop' && c.op === 'key')) || !c.a.every(y => y.k === 'ref')) return false;
      const [l, r] = c.a, mine = l.col, inner = fr.has(mine) ? r.col : l.col;
      return (fr.has(l.col) !== fr.has(r.col)) && neverBlank(x.rel.src, inner);
    });
  }
  if (x.k === 'pop') return ['and', 'eq', 'ne', 'lt', 'le', 'gt', 'ge', 'in', 'notnull'].includes(x.op) && x.a.every(blankFails);
  if (x.k === 'op' && x.op === 'and') return x.a.every(blankFails);
  // DAX's IN of a column and constants, likewise: Item[Brand] IN {"a", "b"}.
  if (x.k === 'op' && x.op === 'in' && x.a[0]?.k === 'ref' && x.a.length > 1) {
    return x.a.slice(1).every(y => y.k === 'lit' && ![null, undefined, 0, '', false].includes(y.v) && !(typeof y.v === 'bigint' && y.v === 0n));
  }
  if (x.k === 'op' && x.op === 'eq' && x.a.length === 2) {
    const lit = x.a.find(y => y.k === 'lit'), other = x.a.find(y => y !== lit);
    return !!lit && other?.k === 'ref' && ![null, undefined, 0, '', false].includes(lit.v) && !(typeof lit.v === 'bigint' && lit.v === 0n);
  }
  return false;
}

// A join of a scan's rows (base: its columns) to the keys of a table joined to its one side (in
// joins) that an inner join of rel on `on` keeps, or null: on reads that table's columns and rel's
// alone, and a blank fails it (a = , or a ≡ to a column of rel never blank: a row of no row of
// the table meets none).
function memberOf(lw, joins, base, rel, on) {
  const rc = new Set(rel.cols), cs = conjuncts(on);
  for (const J of joins) {
    const jo = J.on;
    if (J.kind !== 'left' || jo?.k !== 'pop' || jo.op !== 'eq' || !jo.a.every(x => x.k === 'ref')) continue;
    const [to, fk] = jo.a;
    if (!J.rel.cols.includes(to.col) || !base.has(fk.col) || !lw.oneSideOf(to.col, fk.col)) continue;
    const jc = new Set(J.rel.cols);
    const reads = cs.map(c => [...scalarReads(c).cols]);
    if (reads.some(r => r.some(x => !jc.has(x) && !rc.has(x))) || !reads.some(r => r.some(x => jc.has(x)))) continue;
    const { rel: jr, map: m } = clone(J.rel), { rel: rr, map: m2 } = clone(rel);
    for (const [k, v] of m2) m.set(k, v);
    const safe = cs.some(c => {
      if (!c.a || c.a.length !== 2 || !c.a.every(y => y.k === 'ref')) return false;
      const [l, r] = c.a, mine = jc.has(l.col) ? r.col : jc.has(r.col) ? l.col : null;
      if (!mine || !rc.has(mine)) return false;
      return (c.k === 'pop' && c.op === 'eq') || (((c.k === 'pop' && c.op === 'key') || (c.k === 'op' && c.op === 'eqs')) && neverBlank(rel, mine));
    });
    if (!safe) return null;
    // The table's keys the join keeps, distinct: an inner join of the scan to them on its key.
    const keys = P.distinct(P.project(P.join('inner', jr, rr, subst(on, m)), [{ name: to.col.name, expr: P.ref(m.get(to.col)), t: to.col.t }]));
    return { kind: 'inner', rel: keys, on: P.eq(fk, P.ref(keys.cols[0])) };
  }
  return null;
}

// A join of a scan's rows to the keys of a table joined to its one side that condition c keeps,
// or null: c reads that table's columns alone, and a blank fails it.
function keptOf(lw, joins, base, c) {
  const reads = [...scalarReads(c).cols];
  if (!reads.length || !blankFails(c)) return null;
  for (const J of joins) {
    const jo = J.on;
    if (J.kind !== 'left' || jo?.k !== 'pop' || jo.op !== 'eq' || !jo.a.every(x => x.k === 'ref')) continue;
    const [to, fk] = jo.a;
    if (!J.rel.cols.includes(to.col) || !base.has(fk.col) || !lw.oneSideOf(to.col, fk.col)) continue;
    if (!reads.every(x => J.rel.cols.includes(x))) continue;
    const { rel: jr, map: m } = clone(J.rel);
    const keys = P.distinct(P.project(P.select(jr, subst(c, m)), [{ name: to.col.name, expr: P.ref(m.get(to.col)), t: to.col.t }]));
    return { kind: 'inner', rel: keys, on: P.eq(fk, P.ref(keys.cols[0])) };
  }
  return null;
}

// Whether column col of plan relation r is never NULL: declared so, kept by a condition a blank
// fails that reads it alone, or so in every arm and source it comes from.
function neverBlank(r, col, depth = 0) {
  if (col.nn) return true;
  if (!r || depth > 40) return false;
  const at = r.cols.indexOf(col);
  switch (r.k) {
    case 'select':
      return conjuncts(r.pred).some(c => { const rd = scalarReads(c); return !rd.query && rd.cols.size === 1 && rd.cols.has(col) && blankFails(c); })
        || neverBlank(r.src, col, depth + 1);
    case 'distinct': return neverBlank(r.src, col, depth + 1);
    case 'project': { const it = r.items.find(i => i.col === col); return !!it && (it.expr.k === 'ref' ? neverBlank(r.src, it.expr.col, depth + 1) : !!it.expr.nn); }
    case 'union': return at >= 0 && r.srcs.every((s, k) => neverBlank(s, r.picks[k][at], depth + 1));
    case 'values': return at >= 0 && r.rows.every(row => row[at]?.k === 'lit' && row[at].v != null);
    case 'join': return r.left.cols.includes(col) ? (r.kind !== 'right' && neverBlank(r.left, col, depth + 1)) : (r.kind === 'inner' || r.kind === 'cross') && neverBlank(r.right, col, depth + 1);
    case 'shared': return at >= 0 && neverBlank(r.def.rel, r.picks[at], depth + 1);
    case 'apply': return r.left.cols.includes(col) ? neverBlank(r.left, col, depth + 1) : !r.outer && neverBlank(r.right, col, depth + 1);
  }
  return false;
}

// Whether each row of table x is of one row of each model table its columns come from: the rows
// of a scan, filtered, projected, distinct, grouped (SUMMARIZE), ordered, or a variable of those.
// The keys of key row kid that x (an IR table, a filter) reads where they decide its rows: a
// read in a scan's filter counts only when that filter reaches the scan's table (one on a table
// that filters no table of the scan is idle there).
function keysThatFilter(x, kid, model) { return walkFiltering(x, model, kid); }
// The rows x reads where they decide its rows (as keysThatFilter, every row's id).
function rowsThatFilter(x, model) { return walkFiltering(x, model, null); }
function walkFiltering(x, model, kid) {
  const out = new Set(), seen = new Set();
  const walk = y => {
    if (!y || typeof y !== 'object' || seen.has(y)) return;
    seen.add(y);
    if (Array.isArray(y)) { y.forEach(walk); return; }
    if (y.k === 'col' && y.row) { if (kid == null) out.add(y.row.id); else if (y.row.id === kid) out.add(y.ref); return; }
    for (const [k, v] of Object.entries(y)) {
      if (k === 'row' || k === 'lrow' || k === 'cols' || (k === 'table' && !v?.k) || k === 'base' || k === 'lineage') continue;
      if (k === 'ctx' && v?.filters) {
        const state = y.k === 'scan' ? model.state(v.mods) : null;
        for (const g of v.filters) if (!state || g.cols.some(c => model.reaches(c.table, y.table, state))) walk(g);
        continue;
      }
      walk(v);
    }
  };
  walk(x);
  return out;
}

// Whether each row of table x is one row of a model table: its rows, filtered, projected, ...; VALUES
// and ALL with the table's blank row too (withblank: its blank row is one more row of it, and a
// mapping lists it: Fusion.mapping).
// Whether every aggregate in x is over rows of `table` alone (the scan it reads is of that table).
function aggregatesOnly(x, table, seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return true;
  seen.add(x);
  if (x.k === 'agg') {
    let src = x.src;
    while (src && src.k !== 'scan' && src.src) src = src.src;
    if (src?.k !== 'scan' || src.table !== table) return false;
  }
  for (const [k, v] of Object.entries(x)) {
    if (k === 'row' || k === 'lrow' || k === 'cols' || k === 'table' || k === 'base' || k === 'lineage') continue;
    if (Array.isArray(v) ? !v.every(y => aggregatesOnly(y, table, seen)) : (v && typeof v === 'object' && !aggregatesOnly(v, table, seen))) return false;
  }
  return true;
}

// The row object of id `id` that a table or a filter x reads (a column of it), or null.
function rowById(x, id, seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return null;
  seen.add(x);
  if (x.k === 'col' && x.row?.id === id) return x.row;
  for (const [k, v] of Object.entries(x)) {
    if (k === 'row' || k === 'lrow' || k === 'cols' || k === 'table' || k === 'base' || k === 'lineage') continue;
    if (k === 'ctx') { for (const f of v.filters) { const r = rowById(f, id, seen); if (r) return r; } continue; }
    const r = Array.isArray(v) ? v.reduce((acc, y) => acc ?? rowById(y, id, seen), null) : rowById(v, id, seen);
    if (r) return r;
  }
  return null;
}

function ownRows(x) {
  if (!x) return false;
  if (x.k === 'scan') return true;
  if (['filter', 'project', 'distinct', 'group', 'topn', 'shared', 'window', 'withblank'].includes(x.k)) return ownRows(x.src);
  return false;
}

// The aggregates whose value over the rows a condition keeps is their value over all the rows with
// their argument blank where it does not hold (CASE WHEN q THEN x): those a group's scan can hold
// beside others under other conditions. COUNTROWS as a count of CASE WHEN q THEN 1.
const MERGES = new Set(['sum', 'avg', 'min', 'max', 'count', 'count0', 'countrows', 'dcountnb', 'dcount0', 'median', 'stdev_s', 'stdev_p', 'var_s', 'var_p']);

// The aggregates that are blank over no rows: one a mapping takes, by keys its rows have none
// of, is blank there as the aggregate over no rows is.
const NULL_EMPTY = new Set(['sum', 'avg', 'min', 'max', 'count', 'countrows', 'dcount', 'dcountnb', 'countblank', 'median', 'stdev_s', 'stdev_p', 'var_s', 'var_p']);
const mayHoldNull = c => !c.unique && c.nullable !== false;
// Whether values `left` are a row of relation `rel` (its values `right`), a blank matching a
// blank as in DAX: where no blank can meet a blank (blanks false), = says the same as ≡, and the
// test is a membership (`member`: a printer writes one column of it as IN).
// A filter's predicate as the ghost member holds it (Lowerer.ghostTable): its columns blank, each
// comparison a test of a set of rows it is not in. keyCol: the predicate is on the relationship's
// key, which holds as SQL's NULL does. neg: the predicate under a NOT.
// A filter that is a table of T's rows, as the ghost member holds it: every value of a column of
// T (VALUES, ALL, DISTINCT of it, no filter on the scan) holds it, FILTER over such a table holds
// it where its predicate does (ghostTruth), any other table not; null for a table of constants
// (the ghost's blank is in it or not).
function ghostTable(x, T, keyCol, reaches = null) {
  while (x.k === 'shared') x = x.src;
  if (x.k === 'rows') return null;
  if (x.k === 'filter') {
    const s = ghostTable(x.src, T, keyCol);
    // The key's values too: FILTER(ALL('ship_mode'[sm_ship_mode_sk]), [Catalog Sales Quantity] > ..)
    // holds the ghost where it passes (TPC-DS SF1 adv-r2-var-table-reused-ship-mode-filter).
    if (s === true && reaches && valuesOf(x.src, T) && readsRowsOf(x.pred, reaches)) return 'dynamic';
    return s === true && ghostTruth(x.pred, keyCol);
  }
  if (x.k === 'distinct' || x.k === 'project') return ghostTable(x.src, T, keyCol);
  // Filters on other tables' columns (a group's) leave T's values whole (fuzz2-0124).
  if (x.k === 'scan') return x.base === T && !x.ctx?.filters?.some(f => f.cols?.some(c => c.table === T)) && !x.ctx?.mods;
  // A table computed otherwise (TOPN of a SUMMARIZECOLUMNS grouped by T[c], the ghost a group of
  // it): as a table of constants, the ghost in it where a blank is (TPC-DS SF1
  // adv-rp-store-bar-manager-top3-profit).
  return null;
}
// Whether expression x is blank wherever the storage engine's aggregates in it, grouped by table
// t's key, are: an aggregate of a table whose rows reach t (reaches), under a filter on t's
// columns (the key's, a time shift of it; not one CALCULATE removed), and DAX's blank arithmetic
// over such aggregates. An iterator over another table's values (MINX(VALUES(..), ..)), RANKX,
// IF(ISBLANK(..), 0, ..), COALESCE: not (Power BI runs them over the key's values).
const hasCase = x => {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'case') return true;
  if (x.k === 'op' || x.k === 'fn') return x.a.some(hasCase);
  if (x.k === 'agg') return hasCase(x.arg);
  return false;
};
// VALUES(T[c]), DISTINCT, ALL of T's columns: distinct(project(scan of T)).
function valuesOf(x, T) {
  while (x.k === 'shared') x = x.src;
  return x.k === 'distinct' && x.src?.k === 'project' && x.src.src?.k === 'scan' && x.src.src.table === T && x.cols.every(c => c.lineage?.table === T);
}
// Table x, FILTER(VALUES(T[c]), p), its VALUES with the ghost member (withblank, ghost).
function withGhost(x, T) {
  if (x.k === 'shared') return withGhost(x.src, T);
  if (x.k === 'filter') { ghostRows.add(x.row); return { ...x, src: withGhost(x.src, T) }; }
  if (valuesOf(x, T)) return { ...ir.withBlank(x, T, x.src.src.ctx), ghost: true };
  return x;
}
// An expression the formula engine computes from its aggregates' values: an IF, a COALESCE
// over them (not inside an aggregate: the storage engine's own row by row).
// Its test an aggregate of a table on a many side (reaches); IF(HASONEVALUE('store'[..]), ..),
// IF(DISTINCTCOUNT('store'[s_city]) > 1, ..) are not (fuzz2-0074, fuzz-0066).
// MAX(a, b) and MIN(a, b) as compiled: CASE WHEN a > b THEN a WHEN b > a THEN b ELSE COALESCE(a, b).
const pickOf = x => x.k === 'case' && x.w.length === 2 && x.e?.k === 'fn' && x.e.name === 'coalesce' && x.e.a.length === 2
  && x.w[0][0].k === 'op' && x.w[0][0].a[0] === x.w[0][1] && x.w[0][0].a[1] === x.w[1][1] && x.w[0][1] === x.e.a[0] && x.w[1][1] === x.e.a[1];
const hasSame = x => !!x && typeof x === 'object' && ((x.k === 'fn' && x.name === 'same')
  || (x.k === 'agg' ? hasSame(x.arg) : x.k === 'op' || x.k === 'fn' ? x.a.some(hasSame) : x.k === 'case' ? x.w.some(([c, v]) => hasSame(c) || hasSame(v)) || hasSame(x.e) : false));
function feOnly(x, reaches) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'rankw') return true;
  // A RANKX (its value written twice: same), an iterator's body's too (AVERAGEX(VALUES(..),
  // RANKX(..)): fuzz2-0096).
  if (hasSame(x)) return true;
  // MAX(a, b), MIN(a, b): the larger of two values, not an IF (fuzz2-0099).
  if (pickOf(x)) return x.w.some(([, v]) => feOnly(v, reaches));
  if (x.k === 'case' && x.w.some(([c]) => readsRowsOf(c, reaches))) return true;
  if (x.k === 'fn' && x.name === 'coalesce') return true;
  // A number's kind's choice (ir.fixedIf): its value's, either way.
  if (x.k === 'fn' && x.name === 'fixedif') return feOnly(x.a[2], reaches);
  // An IF one of whose branches is MAX(a, b), MIN(a, b) (tpcdssf probe ri-ghost-if-dimension-test:
  // IF(DISTINCTCOUNT('item'[..]) > .., 1, MAX([Store Revenue], ..)) blank in the ghost's group;
  // IF(.., 1, [Store Revenue]) and MAX(a, b) alone not; TPC-DS SF1 fuzz2-0075).
  if (x.k === 'case') return [...x.w.map(([, v]) => v), x.e].some(v => (v && pickOf(v)) || feOnly(v, reaches));
  if (x.k === 'op' || x.k === 'fn') return x.a.some(y => feOnly(y, reaches));
  // An iterator's body: MINX(VALUES(..), a + IF([..] > 1000, ..)) (TPC-DS SF1 fuzz2-0095).
  if (x.k === 'agg' && x.arg && ['min', 'max', 'sum', 'avg'].includes(x.fn)) return feOnly(x.arg, reaches);
  return false;
}
// Whether an aggregate in x (its filters' too) reads a table that reaches T (reaches).
// The scan under an aggregate's table: through its filters, projections and the like, and
// INTERSECT(a, b), EXCEPT(a, b), which have no row where a has none (TPC-DS SF1
// adv-r2-basket-items-in-both-channels: their COUNTROWS by the date's ghost).
function scanOf(sc) {
  while (sc && sc.k !== 'scan') sc = sc.src ?? ((sc.k === 'intersect' || sc.k === 'except') ? sc.srcs[0] : null);
  return sc;
}
function readsRowsOf(x, reaches, seen = new Set(), test = null) {
  if (!x || typeof x !== 'object' || seen.has(x)) return false;
  seen.add(x);
  if (test) {
    if (x.k === 'agg' && test(x)) return true;
  } else if (x.k === 'agg') {
    const sc = scanOf(x.src);
    if (sc?.k === 'scan' && sc.base && reaches(sc.base, sc)) return true;
  }
  for (const [k, v] of Object.entries(x)) {
    if (k === 'table' || k === 'base' || k === 'lineage') continue;
    if (Array.isArray(v) ? v.some(y => readsRowsOf(y, reaches, seen, test)) : readsRowsOf(v, reaches, seen, test)) return true;
  }
  return false;
}
// Whether a filter on the columns keys is in x (a time shift's table of dates, from the group's
// month: SAMEPERIODLASTYEAR by 'date_dim'[d_moy], fuzz2-0045).
function filtersOn(x, keys, seen = new Set()) {
  if (!x || typeof x !== 'object' || seen.has(x)) return false;
  seen.add(x);
  if (x.kind && Array.isArray(x.cols) && x.cols.some(c => keys.has(c))) return true;
  for (const [k, v] of Object.entries(x)) {
    if (k === 'table' || k === 'base' || k === 'lineage') continue;
    if (Array.isArray(v) ? v.some(y => filtersOn(y, keys, seen)) : filtersOn(v, keys, seen)) return true;
  }
  return false;
}
// An aggregate of rows that reach t (reaches) under a filter on the group's columns keys (or one
// from them: a time shift).
function keyedAgg(x, reaches, keys) {
  const sc = scanOf(x.src);
  return sc?.k === 'scan' && !!sc.base && reaches(sc.base, sc) && !!sc.ctx?.filters?.some(f => f.cols?.some(c => keys.has(c)) || filtersOn(f.src ?? f.pred, keys));
}
// Expression x as the ghost's group computes it (Lowerer.level): left to right, an aggregate that
// reads no rows reaching T (reach), before one that does, blank. st.seen: one that does was.
// A dimension's HASONEVALUE, SELECTEDVALUE (HASONEVALUE('store'[s_state]) by ship mode) is not one
// of those: its value there (fuzz2-0074); its COUNTROWS is (fuzz2-0126).
// A plan scalar without the compiler's notes on the value it came from (a number's kind row by
// row, a measure's: ir.kindOf, ir.readsMeasure), which hold the compiler's nodes, not the plan's.
function planOnly(x) {
  if (!x || typeof x !== 'object' || !('kinds' in x || 'varies' in x || 'measure' in x)) return x;
  const { kinds, varies, measure, ...rest } = x;
  return rest;
}
function ghostVariant(x, reach, st, dim) {
  if (!x || typeof x !== 'object' || x.kind) return x;
  if (x.k === 'agg') {
    let sc = x.src;
    while (sc && sc.k !== 'scan' && sc.src) sc = sc.src;
    // An iterator over another table's rows (AVERAGEX(VALUES('item'[..]), ..)): its body, row by
    // row (fuzz2-0126).
    if (x.arg && sc?.base && !reach(sc.base) && readsRowsOf(x.arg, reach)) {
      const arg = ghostVariant(x.arg, reach, st, dim);
      return arg === x.arg ? x : { ...x, arg };
    }
    // COUNTROWS(FILTER(VALUES(<another table>[..]), p)): p row by row; an IF's branch filtered by
    // the row (a measure: its context transition) is blank there, its branch of the group's own
    // aggregates not (tpcdssf fuzz3-0055, ri-ghost-filter-count).
    let f = x.src;
    while (f?.k === 'shared') f = f.src;
    if (x.fn === 'countrows' && f?.k === 'filter' && sc?.base && !reach(sc.base) && readsRowsOf(f.pred, reach)) {
      const pred = ghostVariant(f.pred, reach, { ...st, row: f.row.id }, dim);
      if (pred === f.pred) return x;
      return { ...x, src: { ...f, pred } };
    }
    // COUNTROWS(FILTER(<rows that reach T>, p)): p's parts the same on every row (a VAR's
    // MIN('Bands'[Lo]) of another table) are computed before it, blank there unless an aggregate
    // of rows that reach T was (TPC-DS SF1 adv-r2-segmentation-customers-revenue-bands; tpcdssf
    // ri-ghost-fact-values-filter: [Store Revenue] > 0 alone counts).
    if (x.fn === 'countrows' && f?.k === 'filter' && !st.seen && readsRowsOf(x, reach)) {
      const pred = hoistedBlank(f.pred, f.row.id, reach);
      st.seen = true;
      return pred === f.pred ? x : { ...x, src: { ...f, pred } };
    }
    if (readsRowsOf(x, reach)) { st.seen = true; return x; }
    return st.seen || (sc?.base && dim(sc.base) && ['hasone', 'single'].includes(x.fn)) ? x : ir.lit(null, x.t);
  }
  const all = ys => {
    const out = ys.map(y => ghostVariant(y, reach, st, dim));
    return out.every((y, i) => y === ys[i]) ? ys : out;
  };
  if (x.k === 'op' || x.k === 'fn') { const a = all(x.a); return a === x.a ? x : { ...x, a }; }
  if (pickOf(x)) {
    const [a, b] = all([x.w[0][1], x.w[1][1]]);
    if (a === x.w[0][1] && b === x.w[1][1]) return x;
    return { ...x, w: [[{ ...x.w[0][0], a: [a, b] }, a], [{ ...x.w[1][0], a: [b, a] }, b]], e: { ...x.e, a: [a, b] } };
  }
  // An IF's test is its value (fuzz2-0057: IF([Archive Files] > 0, ..) by year takes its branch).
  if (x.k === 'case') {
    // Its branches are alternatives: each from the state before them.
    const st0 = st.seen;
    const vs = [...x.w.map(([, v]) => v), x.e ?? null].map(y => {
      if (st.row != null && y && ir.rowRefs(y, st.row).size) return ir.lit(null, y.t);
      const s1 = { seen: st0, row: st.row }; const v = ghostVariant(y, reach, s1, dim); st.seen ||= s1.seen; return v;
    });
    if (vs.every((y, i) => y === (i < x.w.length ? x.w[i][1] : x.e ?? null))) return x;
    return { ...x, w: x.w.map(([c], i) => [c, vs[i]]), e: vs[x.w.length] ?? x.e };
  }
  return x;
}
// Predicate x of FILTER's row `row` with its aggregates that do not read that row nor rows that
// reach T (reach) blank.
function hoistedBlank(x, row, reach) {
  if (!x || typeof x !== 'object') return x;
  if (x.k === 'agg') return !ir.rowRefs(x, row).size && !readsRowsOf(x, reach) ? ir.lit(null, x.t) : x;
  if (x.k === 'op' || x.k === 'fn') {
    const a = x.a.map(y => hoistedBlank(y, row, reach));
    return a.every((y, i) => y === x.a[i]) ? x : { ...x, a };
  }
  if (x.k === 'case') {
    const w = x.w.map(([c, v]) => [hoistedBlank(c, row, reach), hoistedBlank(v, row, reach)]), e = hoistedBlank(x.e, row, reach);
    return w.every(([c, v], i) => c === x.w[i][0] && v === x.w[i][1]) && e === x.e ? x : { ...x, w, e };
  }
  return x;
}
// The terms of a sum x that are blank without their rows (blankWithoutRows).
function seTerms(x, t, reaches) {
  if (blankWithoutRows(x, t, reaches)) return [x];
  // COUNTROWS(FILTER(VALUES(<another table>[..]), p)), p of the rows that reach t: the ghost's
  // group when it counts a row there (ghostVariant: as the group computes it; fuzz3-0055).
  if (x?.k === 'agg' && x.fn === 'countrows') {
    let f = x.src, sc = x.src;
    while (f?.k === 'shared') f = f.src;
    while (sc && sc.k !== 'scan' && sc.src) sc = sc.src;
    if (f?.k === 'filter' && sc?.base && sc.base !== t && !reaches(sc.base) && readsRowsOf(f.pred, reaches)) return [x];
  }
  if (x?.k === 'op' && (x.op === 'add' || x.op === 'sub')) return x.a.flatMap(y => seTerms(y, t, reaches));
  // An iterator (MAXX(VALUES(..), v * 2 + [Archive Source Rows])): over its body's terms
  // (TPC-DS SF1 fuzz2-0105, by ship mode's ghost).
  if (x?.k === 'agg' && x.arg && ['min', 'max', 'sum', 'avg'].includes(x.fn)) return seTerms(x.arg, t, reaches).map(arg => ({ ...x, arg }));
  if (x && pickOf(x)) return [x.w[0][1], x.w[1][1]].flatMap(y => seTerms(y, t, reaches));
  if (x?.k === 'fn' && ['divide', 'cydivide', 'currency'].includes(x.name)) return seTerms(x.a[0], t, reaches);
  if (x?.k === 'fn' && x.name === 'fixedif') return seTerms(x.a[2], t, reaches);
  if (x?.k === 'op' && (x.op === 'mul' || x.op === 'div')) return x.a.flatMap(y => seTerms(y, t, reaches));
  // An IF whose test reads no rows that reach t (IF(SELECTEDVALUE('item'[..]) = .., ..) by date):
  // its branches' (fuzz3-0069).
  if (x?.k === 'case' && !x.w.some(([c]) => readsRowsOf(c, reaches))) return [...x.w.map(([, v]) => v), ...(x.e ? [x.e] : [])].flatMap(y => seTerms(y, t, reaches));
  return [];
}
function blankWithoutRows(x, t, reaches, loose = false, keys = null) {
  if (!x) return false;
  const r = y => blankWithoutRows(y, t, reaches, loose, keys);
  if (x.k === 'agg') {
    const sc = scanOf(x.src);
    // keys: the group's columns of t, a filter on them (ALL('date_dim'[d_year]) removed the year's
    // group: tpcdssf fuzz2-0118).
    if (sc?.k === 'scan' && !!sc.base && reaches(sc.base, sc) && !!sc.ctx?.filters?.some(f => f.cols?.some(c => c.table === t) && (!keys || f.cols.some(c => keys.has(c)) || filtersOn(f.src ?? f.pred, keys)))) return true;
    // MINX(VALUES(..), e) and its kind: blank where e is, on every row.
    return ['min', 'max', 'sum', 'avg'].includes(x.fn) && !!x.arg && r(x.arg);
  }
  if (x.k === 'lit') return x.v === null;
  if (x.k === 'op') {
    const [l, rr] = x.a;
    // loose: a sum one of whose terms is (its group there by that term: fuzz2-0080).
    if (x.op === 'add' || x.op === 'sub') return loose ? r(l) || r(rr) : r(l) && r(rr);
    if (x.op === 'mul') return r(l) || r(rr);
    if (x.op === 'div' || x.op === 'neg') return r(l);
    return false;
  }
  if (x.k === 'fn') {
    if (x.name === 'divide' || x.name === 'currency' || x.name === 'cydiv' || x.name === 'cydivide') return r(x.a[0]);
    if (x.name === 'fixedif') return r(x.a[2]);
    return !!x.strict && x.a.length > 0 && r(x.a[0]);
  }
  if (x.k === 'case') return x.w.every(([, v]) => r(v)) && r(x.e ?? { k: 'lit', v: null });
  return false;
}
function ghostTruth(x, keyCol, neg = false) {
  const blankLit = y => y?.k === 'lit' && y.v === null;
  if (x.k === 'lit' && typeof x.v === 'boolean') return neg ? !x.v : x.v;
  // ISBLANK of the column itself (of a constant: its own truth; of anything else: unknown, out).
  if (x.k === 'fn' && x.name === 'isblank') {
    const y = x.a[0];
    if (y?.k === 'col') return !neg;
    if (y?.k === 'lit') return (y.v === null) !== neg;
    return false;
  }
  if (x.k !== 'op') return false;
  // A comparison not of the column itself (of constants, of a measure): out.
  if (!['and', 'or', 'not'].includes(x.op) && !x.a.some(y => y?.k === 'col')) return false;
  if (x.op === 'not') return ghostTruth(x.a[0], keyCol, !neg);
  if (x.op === 'and' || x.op === 'or') {
    const [l, r] = x.a.map(y => ghostTruth(y, keyCol, neg));
    return (x.op === 'and') !== neg ? l && r : l || r;
  }
  const blankTest = (x.op === 'eq' || x.op === 'eqs' || x.op === 'in') && x.a.slice(1).some(blankLit) || x.op === 'eq' && blankLit(x.a[0]);
  if (blankTest) return !neg;
  if (keyCol) return false;
  if (x.op === 'eq' || x.op === 'eqs' || x.op === 'in') return neg;
  if (x.op === 'ne') return !neg && !x.a.some(blankLit);
  return false;
}
function member(left, right, rel, blanks) {
  const on = left.map((l, i) => (blanks ? P.same(right[i], l) : P.eq(right[i], l)));
  const x = P.exists(P.select(rel, P.and(on)));
  return blanks ? x : { ...x, member: true };
}
// Whether column i of table x can hold a blank, as far as the compiler can tell.
function mayBeBlank(x, i) {
  if (i == null || i < 0) return true;
  const lit = v => v?.k === 'lit' && v.v !== null;
  switch (x.k) {
    case 'rows': return x.rows.some(r => !lit(r[i]));
    case 'onerow': return !lit(x.vals[i]) && !x.vals[i]?.nn;
    // Rows kept where the column is one of a table's values that are never blank (a date moved,
    // kept where the date column has it: DATEADD's, SAMEPERIODLASTYEAR's) hold no blank there.
    case 'filter': return !keptOnlyIn(x.pred, x.row, i) && mayBeBlank(x.src, i);
    case 'distinct': case 'shared': case 'topn': return mayBeBlank(x.src, i);
    case 'project': {
      if (x.keep && i < x.src.cols.length) return mayBeBlank(x.src, i);
      const e = x.items[x.keep ? i - x.src.cols.length : i]?.expr;
      if (e?.k === 'col' && e.row === x.row) return mayBeBlank(x.src, typeof e.ref === 'number' ? e.ref : x.src.cols.findIndex(c => c.lineage === e.ref));
      return !e?.nn;
    }
    // A column of its own table's rows: blank where the column holds blanks (a stored NULL).
    case 'scan': { const c = x.cols[i]?.lineage; return !(c?.table === x.table) || mayHoldNull(c); }
    case 'union': case 'intersect': case 'except': return x.srcs.some(y => mayBeBlank(y, i));
  }
  return true;
}
// Whether predicate p (on the rows of `row`) holds only where column i is one of a table's values
// none of which is blank: IN a source that holds no blank there, or such a test AND others.
function keptOnlyIn(p, row, i) {
  if (p?.k === 'op' && p.op === 'and') return p.a.some(y => keptOnlyIn(y, row, i));
  if (p?.k !== 'insub' || p.e.length !== 1) return false;
  const e = p.e[0];
  return e.k === 'col' && e.row === row && (e.ref === i || row.cols?.[i] && e.ref === row.cols[i].lineage) && !mayBeBlank(p.src, 0);
}
// Whether a value can't be blank: one that never is, or a column that holds none, read on a row
// of its own table (not through a join that can find no row).
// The rows of an iterator over VALUES that ghostIter gives the ghost member: blank in it.
const ghostRows = new WeakSet();
function nonBlankValue(v) {
  if (v.nn) return true;
  if (v.k !== 'col' || !v.row || ghostRows.has(v.row)) return false;
  const c = typeof v.ref === 'object' ? v.ref : v.row.cols?.[v.ref]?.lineage;
  if (!c || mayHoldNull(c)) return false;
  if (v.row.kind === 'scan' && v.row.base === c.table) return true;
  // VALUES of it: the distinct values of a column of its table's rows.
  let s = v.row.src;
  if (s?.k === 'distinct') s = s.src;
  const item = s?.k === 'project' ? s.items.find(i => i.lineage === c) : null;
  return !!item && item.expr.k === 'col' && item.expr.row?.kind === 'scan' && item.expr.row.base === c.table;
}
// A filter's table as FILTER(..FILTER(scan)..), through table VARs: the scan and the predicates.
function filterChain(x) {
  const preds = [];
  while (x.k === 'filter' || x.k === 'distinct' || x.k === 'shared') {
    if (x.k === 'filter') preds.push({ pred: x.pred, row: x.row });
    x = x.src;
  }
  return x.k === 'scan' ? { scan: x, preds } : null;
}
// A filter's table as FILTER(..DISTINCT(SELECTCOLUMNS(scan, its own columns))..): the scan, the
// predicates on the columns kept, and those columns; or null.
// The table's blank row with them (ALL(T[c]) of a table that has one: withblank) is `blank`.
function valuesChain(x) {
  const preds = [];
  let blank = false;
  for (;;) {
    if (x.k === 'filter') { preds.push({ pred: x.pred, row: x.row }); x = x.src; } else if (x.k === 'distinct' || x.k === 'shared') x = x.src;
    else if (x.k === 'withblank' && !blank && !x.ctx.filters.length) { blank = true; x = x.src; }
    else break;
  }
  if (x.k !== 'project' || x.keep || x.src.k !== 'scan' || !x.items.every(i => i.expr.k === 'col' && i.expr.row === x.row)) return null;
  return { scan: x.src, preds, cols: x.cols, blank };
}
// Whether an expression reads nothing but constants and the columns of `row`.
function plainOf(x, row) {
  switch (x.k) {
    case 'lit': case 'param': return true;
    case 'col': return x.row === row;
    case 'op': case 'fn': return x.a.every(y => plainOf(y, row));
    case 'case': return x.w.every(([c, v]) => plainOf(c, row) && plainOf(v, row)) && plainOf(x.e, row);
  }
  return false;
}
// Two expanded tables that reach the same tables over the same relationships.
function samePaths(a, b) {
  if (a.size !== b.size) return false;
  for (const [n, p] of a) {
    const q = b.get(n);
    if (!q || q.length !== p.length || q.some((h, i) => h.rel !== p[i].rel)) return false;
  }
  return true;
}

// The columns a scalar reads (inside its EXISTS too), and whether it holds an EXISTS.
function scalarReads(x, out = { cols: new Set(), query: false }) {
  if (!x || typeof x !== 'object') return out;
  if (x.k === 'ref') out.cols.add(x.col);
  else if (x.k === 'exists') { out.query = true; free(x.rel).forEach(c => out.cols.add(c)); }
  else if (x.k === 'case') { x.w.forEach(([c, v]) => { scalarReads(c, out); scalarReads(v, out); }); scalarReads(x.e, out); }
  else if (Array.isArray(x.a)) x.a.forEach(y => scalarReads(y, out));
  return out;
}

// The fused groups without whose rows an expression is blank, or null if it can be non-blank
// without any: whether SUMMARIZECOLUMNS can take its groups from them.
function support(x, fusedIn) {
  const all = xs => {
    const out = new Set();
    for (const v of xs) {
      const sp = support(v, fusedIn);
      if (!sp) return null;
      sp.forEach(g => out.add(g));
    }
    return out;
  };
  switch (x.k) {
    case 'lit': return x.v === null ? new Set() : null;
    case 'agg': {
      const g = fusedIn.get(x);
      return g && !['count0', 'dcount0', 'hasone'].includes(x.fn) ? new Set([g]) : null;
    }
    case 'op':
      if (x.op === 'add' || x.op === 'sub') return all(x.a);
      // BLANK() * x and BLANK() / x are blank; x / BLANK() is not (it is infinity).
      if (x.op === 'mul') return support(x.a[0], fusedIn) ?? support(x.a[1], fusedIn);
      if (x.op === 'div' || x.op === 'neg') return support(x.a[0], fusedIn);
      return null;
    case 'fn':
      if (x.name === 'divide' || x.name === 'cydivide') return x.a.length === 2 || (x.a[2].k === 'lit' && x.a[2].v === null)
        ? support(x.a[0], fusedIn) ?? support(x.a[1], fusedIn) : null;
      if (x.name === 'coalesce') return all(x.a);
      if (x.strict || x.name === 'cast') return support(x.a[0], fusedIn);
      return null;
    case 'case': return all([...x.w.map(w => w[1]), x.e]);
    default: return null;
  }
}

// Whether an expression is blank whatever its rows: a
// level of SUMMARIZECOLUMNS whose expressions all are has no group.
function blankOnly(x) {
  const all = xs => xs.every(blankOnly);
  switch (x.k) {
    case 'lit': return x.v === null;
    case 'op':
      if (x.op === 'add' || x.op === 'sub') return all(x.a);
      if (x.op === 'mul') return blankOnly(x.a[0]) || blankOnly(x.a[1]);
      if (x.op === 'div' || x.op === 'neg') return blankOnly(x.a[0]);
      return false;
    case 'fn':
      if (x.name === 'divide' || x.name === 'cydivide') return (x.a.length === 2 || (x.a[2].k === 'lit' && x.a[2].v === null)) && (blankOnly(x.a[0]) || blankOnly(x.a[1]));
      if (x.name === 'coalesce') return all(x.a);
      if (x.strict || x.name === 'cast') return blankOnly(x.a[0]);
      return false;
    case 'case': return all([...x.w.map(w => w[1]), x.e]);
    default: return false;
  }
}

// --- blocks and the columns of their rows ------------------------------------------------

class Block {
  constructor(lw, from, cols) {
    this.lw = lw;
    this.serial = Block.made = (Block.made ?? 0) + 1;   // blocks made later are inside those made before
    this.defDepth = lw.defDepth ?? 0;                    // the definitions it is lowered in
    this.rendered = false;
    this.from = from;          // a relation, or null: one row
    this.cols = cols;          // the table's columns: [{ name, lineage, t }]
    this.joins = [];           // [{ kind, rel, on }]
    this.applies = [];         // [{ rel, outer }]
    this.late = [];            // joins after the applies (that read a value an apply computes): [{ kind, rel, on }]
    this.where = [];
    this.distinct = false;
    this.qualify = null;       // TOPN: { order, n }
    this.out = null;           // [{ expr, name, lineage, t }], or null: the input row's columns
    this.open = true;          // conditions and the output can still be written over the input row
    this.plain = true;         // the output is the input row
    this.res = null;
  }
  outList() {
    if (this.out) return this.out;
    return this.cols.map((c, i) => ({ expr: this.res instanceof ScanRes ? this.res.listed(this.res.table.columns[i]) : this.res.col(i), name: c.name, lineage: c.lineage ?? null, t: c.t }));
  }
  setOut(cols, exprs) {
    this.cols = cols;
    this.out = exprs.map((expr, i) => ({ expr, name: cols[i]?.name ?? `c${i}`, lineage: cols[i]?.lineage ?? null, t: cols[i]?.t ?? expr.t }));
    this.plain = false;
  }
  // The input row: from, its joins and applies, its conditions.
  // A condition that reads none of what the applies compute is tested before them (SQL's WHERE
  // before its SELECT list): an apply is computed for the rows kept, not for every row.
  // No FROM: one row, made here, so nothing reads its column. One row crossed with R, or applied
  // to R (not outer: over no row of R an outer apply is a row of NULLs), is R: then R is the rows
  // (a total's grouping of no keys, ROW's measures), and the one row is in no plan. But not an R
  // that reads a row outside it: applied, it is a value computed for that row (a scalar subquery
  // for an engine that unnests, DuckDB, which runs it as the rows of a derived table 100 times
  // slower: fuzz3-0125, a currency's rate on its last date).
  body() {
    let joins = this.joins, applies = this.applies, r = this.from;
    if (!r && joins[0]?.kind === 'cross') { r = joins[0].rel; joins = joins.slice(1); }
    else if (!r && !joins.length && applies[0] && !applies[0].outer && !free(applies[0].rel).size) { r = applies[0].rel; applies = applies.slice(1); }
    r ??= P.oneRow();
    for (const j of joins) r = P.join(j.kind, r, j.rel, j.on);
    // (A condition before the applies reads none of their columns, the first's included: on R it
    // keeps every row of R or none, as it keeps the one row or not.)
    const made = new Set([...this.applies, ...this.late].flatMap(a => a.rel.cols));
    const after = c => [...scalarReads(c).cols].some(x => made.has(x));
    const early = this.where.filter(c => !after(c)), later = this.where.filter(after);
    if (early.length && made.size) r = P.select(r, P.and(early));
    for (const a of applies) r = P.apply(r, a.rel, a.outer);
    for (const j of this.late) r = P.join(j.kind, r, j.rel, j.on);
    const rest = made.size ? later : this.where;
    if (rest.length) r = P.select(r, P.and(rest));
    return r;
  }
  render() {
    this.rendered = true;
    const list = this.outList();   // first: a column of a related table joins it
    let r = this.body();
    if (this.qualify) {
      r = P.window(r, [], [{ name: 'rank', fn: 'rank', order: this.qualify.order }]);
      r = P.select(r, P.cmp('le', P.ref(r.fns[0].col), this.qualify.n));
    }
    const refs = list.every(o => o.expr.k === 'ref' && r.cols.includes(o.expr.col));
    if (refs && !this.distinct) return { rel: r, list };
    r = P.project(r, list.map(o => ({ name: o.name, expr: o.expr, lineage: o.lineage, t: o.t })));
    if (this.distinct) r = P.distinct(r);
    return { rel: r, list: r.cols.map((c, i) => ({ expr: P.ref(c), name: list[i].name, lineage: list[i].lineage })) };
  }
}

function uniqueColsOf(rel) {
  if (!rel) return null;
  switch (rel.k) {
    case 'shared': case 'filter': case 'topn': return uniqueColsOf(rel.src);
    case 'distinct': return rel.cols.map((_, i) => i);
    case 'group': return rel.keys.map((_, i) => i);
    case 'sc': return rel.levels.length === 1 ? rel.levels[0].active.map(c => rel.keyCols.indexOf(c)).filter(i => i >= 0) : null;
    case 'project': {
      const inner = uniqueColsOf(rel.src);
      if (!inner) return null;
      const out = [];
      for (const idx of inner) {
        const at = rel.items.findIndex(it => it.expr.k === 'col' && it.expr.row === rel.row && it.expr.ref === idx);
        if (at < 0) return null;
        out.push(at);
      }
      return out;
    }
  }
  return null;
}

const colOf = (rel, m) => {
  const c = rel.cols.find(x => x.lineage === m);
  if (!c) throw new Error(`plan: '${m.table.name}'[${m.name}] is not a column of the relation`);
  return c;
};

// The columns of a row, and joins of related tables into its block to reach theirs.
class Res {
  constructor(lw, block, state) {
    this.lw = lw;
    this.block = block;
    this.state = state;
    this.joinRel = new Map();
    this.joinKey = new Map();
  }
  meta(m) {
    const own = this.own(m);
    if (own != null) return own;
    for (const t of this.anchors()) {
      const path = this.lw.model.expand(t, this.state, null, true).get(m.table.name);
      if (path?.length && this.own(path[0].from) != null) return this.via(path, m);
    }
    throw semantic(`'${m.table.name}'[${m.name}] cannot be reached from this row`);
  }
  // Whether meta(m) finds the column (joining nothing).
  reaches(m) {
    const has = y => (this instanceof ScanRes ? y.table === this.table : this.own(y) != null);
    if (has(m)) return true;
    for (const t of this.anchors()) {
      const path = this.lw.model.expand(t, this.state, null, true).get(m.table.name);
      if (path?.length && has(path[0].from)) return true;
    }
    return false;
  }
  // Through the joins of `path` to column m of its last table; a foreign key stands for the key
  // it references when the model is assumed whole (assumeIntegrity: no orphan key).
  via(path, m) {
    const last = path.at(-1);
    if (last.to === m && (this.lw.options.assumeIntegrity || this.lw.hint(last.rel, last.to, last.from) === false) && last.rel.to === m)
      return path.length === 1 ? this.own(last.from) : this.via(path.slice(0, -1), last.from);
    return this.physical(this.join(path), m);
  }
  // Column m as a table's rows list it. The rows as one of the table's own calculated columns sees
  // them (RANKX(ALL(T), ..) in T[c]'s expression) are without c: its value is not computed (a
  // blank), as it is not there to read; c read by name is still a column that depends on itself.
  // (A calculated or query column of the blank row is blank, as Power BI has it: a group of its
  // own, not its expression of blanks: tables-define-column-grouped.)
  listed(m) { return m?.expr && (this.blankRow || this.lw.calcBusy.has(m)) ? ir.lit(null, m.type) : this.meta(m); }
  join(path) {
    const key = path.map(h => `${h.rel.name}${h.from === h.rel.from ? '>' : '<'}`).join('/');
    const seen = this.joinRel.get(key);
    if (seen) return seen;
    const from = path.length === 1 ? this.own(path[0].from) : this.physical(this.join(path.slice(0, -1)), path.at(-1).from);
    const hop = path.at(-1);
    if (!this.block) throw semantic(`'${hop.to.table.name}' cannot be joined here`);
    const rel = this.lw.source(hop.to.table);
    const to = P.ref(colOf(rel, hop.to));
    this.block.joins.push({ kind: 'left', rel, on: P.eq(to, from) });
    this.joinRel.set(key, rel);
    this.joinKey.set(rel, to);
    return rel;
  }
  physical(rel, m) {
    if (!m.expr) return P.ref(colOf(rel, m));
    // A calculated column: its expression on this row, in an empty filter context and without
    // row-level security (one the query defines: under it). Blank where a join found no row.
    const { row, expr } = this.lw.options.calcColumn(m);
    const res = new ScanRes(this.lw, this.block, m.table, rel, this.state);
    const busy = this.lw.calcBusy;
    if (busy.has(m)) throw semantic(`calculated column '${m.table.name}'[${m.name}] depends on itself`);
    busy.add(m);
    let v;
    const value = () => this.lw.scalar(expr, new Map([[row.id, res]]), this.block);
    try { v = m.query ? value() : this.lw.unsecured(value); } finally { busy.delete(m); }
    const key = this.joinKey.get(rel);
    return key ? { k: 'case', w: [[P.notNull(key), v]], e: ir.lit(null, v.t), t: v.t, nn: false } : v;
  }
}

class ScanRes extends Res {
  constructor(lw, block, table, rel, state) {
    super(lw, block, state);
    this.table = table;
    this.rel = rel;
  }
  own(m) { return m.table === this.table ? this.physical(this.rel, m) : null; }
  anchors() { return [this.table]; }
  col(ref) { return this.meta(typeof ref === 'number' ? this.table.columns[ref] : ref); }
  get list() { return this.table.columns.map(c => ({ expr: this.meta(c), lineage: c, name: c.name })); }
}

class WrapRes extends Res {
  constructor(lw, block, list, state) {
    super(lw, block, state);
    this.list = list;   // [{ expr, lineage, name }]
  }
  own(m) { return this.list.find(c => c.lineage === m)?.expr ?? null; }
  anchors() { return [...new Set(this.list.filter(c => c.lineage).map(c => c.lineage.table))]; }
  col(ref) {
    if (typeof ref === 'number') {
      if (!this.list[ref]) throw new Error(`plan: no column ${ref}`);
      return this.list[ref].expr;
    }
    return this.meta(ref);
  }
}

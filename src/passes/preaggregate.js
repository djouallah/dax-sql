// Before Fusion discards the distinction between mapping joins and ordinary joins.
import * as P from '../plan.js';
import * as ir from '../ir.js';
import { free, subst } from './decorrelate.js';
import { text } from './fuse.js';
import { clone } from './clone.js';

const OVER = { sum: 'sum', min: 'min', max: 'max', count: 'sum', countrows: 'sum' };

// The columns a scalar reads (inside its EXISTS too), and whether it holds an EXISTS.
export function scalarReads(x, out = { cols: new Set(), query: false }) {
  if (!x || typeof x !== 'object') return out;
  if (x.k === 'ref') out.cols.add(x.col);
  else if (x.k === 'exists') { out.query = true; free(x.rel).forEach(c => out.cols.add(c)); }
  else if (x.k === 'case') { x.w.forEach(([c, v]) => { scalarReads(c, out); scalarReads(v, out); }); scalarReads(x.e, out); }
  else if (Array.isArray(x.a)) x.a.forEach(y => scalarReads(y, out));
  return out;
}

// Group g's grouping with its rows aggregated before the mappings that repeat them (a mapping
// of the group's class and colour to the outer groups that hold them: each sale once for each
// of those), or null: grouped first by the columns the keys and those joins read, then joined
// and grouped again (sums of sums, the minimum of minima, counts added up). A mapping joined
// on a column that names one row of its table (a date: one or two outer months each) is joined
// first: grouping by it would group little.
export function belowMappings(g, aggs) {
  const b = g.block;
  if (b.from?.k !== 'scan' || b.applies.length || b.distinct || b.qualify) return null;
  if (!aggs.every(a => OVER[a.fn] && !a.extra?.k && !a.extra?.delim && !a.extra?.order?.length)) return null;
  const unique = c => !!c.lineage && (c.lineage.unique || c.lineage.table?.key === c.lineage);
  const fanout = j => j.mapping && !free(j.rel).size && !fanoutBelow(j, unique);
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
function fanoutBelow(j, unique) {
  const mine = new Set(j.rel.cols);
  return [...scalarReads(j.on).cols].some(c => !mine.has(c) && unique(c));
}

// Group g's grouping with its scan's rows aggregated before the joins, or null
// (belowJoins): the scan grouped by the columns of its own the keys and the joins read, those
// groups joined to the other tables, and aggregated again by the keys. An engine that joins every
// row before a GROUP BY above the join cannot know the other side's key is unique; the model can.
// Only for sums, counts, mins and maxes of the scan's own columns, under conditions on its own
// columns or on the joined tables alone, over joins to the one side of its expanded table (each
// row meets at most one row of each, so it is counted once).
export function belowJoins(g, owns, oneSideOf, tableRows, blankFails, model) {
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
    if (oneSideOf(to.col, fk.col)) for (const c of cs) dropped.add(c);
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
  // Grouping by the table's key (of one column or several) is one group a row.
  const { table } = b.from, reads = k => cols.some(c => c.lineage === k);
  if (cols.some(c => c.lineage?.unique) || (table.key && reads(table.key)) || (table.keys?.length && table.keys.every(reads))) return null;
  // When tableRows cardinality hints are provided, skip fact pre-aggregation if the inner GROUP BY
  // grain is near the fact table's row count (pre-grouping barely collapses rows and adds hash cost).
  if (typeof tableRows === 'function') {
    const factRows = tableRows(b.from.table);
    if (typeof factRows === 'number' && factRows > 0) {
      const fkTables = new Set();
      for (const c of cols) {
        const j = keptJoins.find(x => x.on?.k === 'pop' && x.on.op === 'eq' && x.on.a.some(a => a.k === 'ref' && a.col === c));
        // (A key grouped by and not joined, a fact's date: its table's rows too.)
        const to = j ? (j.rel.k === 'scan' ? j.rel.table : null) : model.relationships.find(r => r.from === c.lineage && r.toCard === 'one')?.to.table;
        if (to) fkTables.add(to);
      }
      if (fkTables.size) {
        let est = 1, known = 0;
        for (const tb of fkTables) {
          const n = tableRows(tb);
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
      const arg = owns[i].length ? { k: 'case', w: [[subst(P.and(owns[i]), map), ref]], e: ir.lit(null, a.col.t), t: a.col.t, nn: false } : ref;
      return { col: a.col, fn: OVER[a.fn], arg, extra: { ...a.extra, t: a.col.t } };
    }));
}

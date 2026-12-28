// DuckDB's plan for printing (Dialect.prepareSql): a bound read off a one-row relation tested where
// the fact is scanned, before the fact's joins.
//
//   (F ⋈ D) ⋈ B on F.date > B.max, B one row  =  σ date > (B) (F) ⋈ D
//
// DuckDB orders the joins itself, and where it finds F ⋈ D twice in a statement makes it one shared
// subplan without the bound: every row of F joined and kept, twice, for the bound to drop them all
// (0.2 s was 4). A scalar subquery in the scan's own filter mostly stays with the scan; a bounded
// scan read more than once, what that sharing needs, is one definition of its own, MATERIALIZED,
// which DuckDB takes apart no further.
import * as P from '../plan.js';
import { kids, mapKids, scalarsOf, conjuncts, refsOf } from '../passes/decorrelate.js';
import { canon, text } from '../passes/fuse.js';

const COMPARES = new Set(['eq', 'lt', 'le', 'gt', 'ge']);
const TYPES = new Set(['date', 'datetime', 'int']);

// A grouping of no key, read as it is: exactly one row.
function oneRow(r) {
  while ((r.k === 'project' && r.items.every(i => i.expr.k === 'ref')) || r.k === 'shared') r = r.k === 'shared' ? r.def.rel : r.src;
  return r.k === 'aggregate' && !r.keys.length && !r.sets;
}
// Columns, constants and COALESCE of them: nothing that raises an error on a row a join drops.
const plain = x => x.k === 'lit' || (x.k === 'ref' && TYPES.has(x.col.t)) || (x.k === 'pop' && x.op === 'coalesce' && x.a.every(plain));

export function scalarBounds(plan) {
  const roots = [plan, ...(plan.defs ?? []).map(d => d.rel)];
  let reads = null, changed = false;
  // How many places read each column.
  const count = () => {
    reads = new Map();
    const add = c => reads.set(c, (reads.get(c) ?? 0) + 1);
    const seen = new Set();
    const S = x => {
      if (!x || typeof x !== 'object') return;
      if (x.k === 'ref') add(x.col);
      else if (x.k === 'exists') R(x.rel);
      else if (x.k === 'case') { x.w.forEach(([c, v]) => { S(c); S(v); }); S(x.e); } else x.a?.forEach(S);
    };
    const R = r => {
      if (seen.has(r)) return;
      seen.add(r);
      scalarsOf(r).forEach(S);
      if (r.k === 'union') r.picks.flat().forEach(add);
      if (r.k === 'shared') r.picks.forEach(add);
      if (r.k === 'distinct') r.cols.forEach(add);
      kids(r).forEach(R);
    };
    roots.forEach(R);
  };
  // `conds` on the scan of r that has their columns, below a join at least; null when there is none.
  const push = (r, conds, cols, joined) => {
    if (r.k === 'scan' && joined) return P.select(r, P.and(conds));
    if (r.k === 'select') {
      if (r.src.k === 'scan' && joined) return P.select(r.src, P.and([...conjuncts(r.pred), ...conds]));
      const src = push(r.src, conds, cols, joined);
      return src && P.select(src, r.pred);
    }
    if (r.k !== 'join') return null;
    const own = side => [...cols].every(c => side.cols.includes(c));
    if (own(r.left)) { const left = push(r.left, conds, cols, true); return left && P.join(r.kind, left, r.right, r.on); }
    if (r.kind !== 'left' && own(r.right)) { const right = push(r.right, conds, cols, true); return right && P.join(r.kind, r.left, right, r.on); }
    return null;
  };
  const bound = j => {
    if (j.k !== 'join' || j.kind !== 'inner' || !j.on || j.right.cols.length !== 1 || !oneRow(j.right)) return null;
    const [b] = j.right.cols, conds = conjuncts(j.on);
    if (!conds.every(c => c.k === 'pop' && COMPARES.has(c.op) && c.a.every(plain) && refsOf(c).has(b))) return null;
    const cols = refsOf(j.on);
    cols.delete(b);
    if (!cols.size) return null;
    if (!reads) count();
    let here = 0;
    const put = x => {
      if (x.k === 'ref' && x.col === b) { here++; return { k: 'scalar', rel: j.right, t: b.t, nn: false }; }
      return x.a ? { ...x, a: x.a.map(put) } : x;
    };
    const own = conds.map(put);
    return reads.get(b) === here ? push(j.left, own, cols, false) : null;
  };
  const visit = rel => {
    const r = mapKids(rel, visit), out = bound(r);
    if (out) changed = true;
    return out ?? r;
  };
  for (const d of plan.defs ?? []) d.rel = visit(d.rel);
  const out = visit(plan);
  return changed ? shareBounded(out) : plan;
}

const isBounded = r => r.k === 'select' && r.src.k === 'scan' && conjuncts(r.pred).some(holdsScalar);
const holdsScalar = x => x.k === 'scalar' || !!x.a?.some(holdsScalar);

// The bounded scans the plan has more than once (one table, the same conditions): one definition.
function shareBounded(plan) {
  const defs = plan.defs ?? [], groups = new Map();
  const collect = (r, at) => {
    if (isBounded(r)) {
      const names = new Map(r.src.cols.map(c => [c, c.lineage.id]));
      const say = x => (x.k === 'scalar' ? `scalar(${canon(x.rel, true).key})` : x.k === 'pop' ? `${x.op}${x.name ?? ''}(${x.a.map(say).join(',')})` : text(x, names));
      const key = `${r.src.table.name}|${conjuncts(r.pred).map(say).sort().join('|')}`;
      if (!groups.has(key)) groups.set(key, { at, reads: [] });
      groups.get(key).reads.push(r);
    }
    kids(r).forEach(k => collect(k, at));
  };
  defs.forEach((d, i) => collect(d.rel, i));
  collect(plan, defs.length);
  const put = new Map(), made = [];
  for (const { at, reads } of groups.values()) {
    if (reads.length < 2) continue;
    // Its columns: every reader's, by the model column each is.
    const [first] = reads, by = new Map(first.src.cols.map(c => [c.lineage, c]));
    for (const r of reads) for (const c of r.src.cols) if (!by.has(c.lineage)) by.set(c.lineage, c);
    const cols = [...by.values()], def = P.definition(P.select({ ...first.src, cols }, first.pred), 0);
    def.fence = true;
    made.push({ at, def });
    for (const r of reads) {
      const s = P.shared(def);
      put.set(r, P.projectAs(s, r.src.cols.map(c => ({ col: c, expr: P.ref(s.cols[cols.indexOf(by.get(c.lineage))]) }))));
    }
  }
  if (!made.length) return plan;
  const swap = r => put.get(r) ?? mapKids(r, swap);
  for (const d of defs) d.rel = swap(d.rel);
  const out = swap(plan);
  // Each before the first that reads it, after what its bound reads.
  out.defs = [...defs, null].flatMap((d, i) => [...made.filter(m => m.at === i).map(m => m.def), ...(d ? [d] : [])]);
  return out;
}

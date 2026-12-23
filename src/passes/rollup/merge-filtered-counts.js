// Two counts of the same rows by the same keys, one of those a row of Q matches and one of those
// none does (returning and new customers: whose first date is before the year, or is not), read the
// rows once: L joined to Q once, one grouping, a count for each condition.
//
//   γ_{K; COUNT(*)}(L ⋈_{k ∧ c} Q)                               the rows matched
//   γ_{K; COUNT(*)}(σ ¬COALESCE(hit ≠ NULL ∧ c, FALSE) (L ⟕_k π(Q, hit = 1)))   those not
//     ->  π σ_{n > 0} γ_{K; COUNT(CASE WHEN .. THEN 1 END) → n, ..}(L ⟕_k π(Q, hit = 1))
//
// Each is left the same grouping, which `share` then makes one definition. Q has one row at most for
// each k, so the left join repeats no row of L; a group with no row counted is left out, as it was.
import * as P from '../../plan.js';
import { kids, mapKids, mapScalars, scalarsOf, conjuncts, existsOf, free, subst } from '../decorrelate.js';
import { clone } from '../clone.js';
import { deepRefs, hasExists, uniqueOnCols, canonExpanded, unwrapRefProject, mapExists } from './helpers.js';

const one = { k: 'lit', v: 1, t: 'int', nn: true };

// A count's rows as { L, Q, pairs: [{ op, l, q }], cond (over L's and Q's columns), matched }.
function parts(r) {
  if (r.k !== 'aggregate' || r.sets || !r.keys.length || r.aggs.length !== 1 || r.aggs[0].fn !== 'count_star') return null;
  if (r.keys.some(k => k.expr.k !== 'ref') || free(r).size) return null;
  // The rows under projections that only name their columns; `keys`: the columns they are there.
  let { rel: j, colMap } = unwrapRefProject(r.src), matched = true, anti = null;
  const keys = r.keys.map(k => colMap.get(k.expr.col));
  if (j.k === 'select') {
    const x = j.pred;
    const inner = x.k === 'pop' && x.op === 'not' && x.a[0].k === 'pop' && x.a[0].op === 'coalesce' && x.a[0].a.length === 2 ? x.a[0] : null;
    if (!inner || !(inner.a[1].op === 'false' || inner.a[1].v === false)) return null;
    matched = false;
    anti = conjuncts(inner.a[0]);
    j = j.src;
  }
  if (j.k !== 'join' || j.kind !== (matched ? 'inner' : 'left') || !j.on || hasExists(j.on)) return null;
  const L = j.left, inL = new Set(L.cols);
  if (keys.some(c => !inL.has(c))) return null;
  let Q = j.right, conds = [];
  const pairs = [];
  for (const c of conjuncts(j.on)) {
    const [a, b] = c.a ?? [];
    if (c.k === 'pop' && (c.op === 'key' || c.op === 'eq') && a.k === 'ref' && b.k === 'ref' && inL.has(a.col) !== inL.has(b.col)) {
      pairs.push(inL.has(a.col) ? { op: c.op, l: a.col, q: b.col } : { op: c.op, l: b.col, q: a.col });
    } else conds.push(c);
  }
  if (!matched) {
    // Q under a mark that is 1 on each of its rows, which the condition tests.
    if (conds.length || Q.k !== 'project') return null;
    const mark = Q.items.find(i => i.expr.k === 'lit' && i.expr.v === 1);
    if (!mark || Q.items.some(i => i !== mark && i.expr.k !== 'ref')) return null;
    const isMark = c => c.k === 'pop' && c.op === 'notnull' && c.a[0].k === 'ref' && c.a[0].col === mark.col;
    if (!anti.some(isMark)) return null;
    const names = new Map(Q.items.filter(i => i !== mark).map(i => [i.col, i.expr.col]));
    conds = anti.filter(c => !isMark(c)).map(c => subst(c, names));
    if (conds.some(c => deepRefs(c).has(mark.col)) || pairs.some(p => !names.has(p.q))) return null;
    pairs.forEach(p => { p.q = names.get(p.q); });
    Q = Q.src;
  }
  if (!pairs.length || !conds.length || conds.some(hasExists)) return null;
  const both = new Set([...L.cols, ...Q.cols]);
  if (conds.some(c => [...deepRefs(c)].some(x => !both.has(x))) || !uniqueOnCols(Q, pairs.map(p => p.q))) return null;
  return { r, keys, L, Q, pairs, conds, matched };
}

export function mergeFilteredCounts(root) {
  const found = [], seen = new Set(), memo = new WeakMap();
  const visit = r => {
    if (!r || seen.has(r)) return;
    seen.add(r);
    const p = parts(r);
    if (p) found.push(p);
    kids(r).forEach(visit);
    for (const x of scalarsOf(r)) existsOf(x).forEach(visit);
  };
  for (const d of root.defs ?? []) visit(d.rel);
  visit(root.src);
  if (found.length < 2) return root;

  const groups = new Map();
  for (const p of found) {
    p.cl = canonExpanded(p.L, memo);
    p.cq = canonExpanded(p.Q, memo);
    const at = (c, col) => c.idxOf.get(col);
    const places = [...p.keys.map(c => at(p.cl, c)), ...p.pairs.flatMap(x => [at(p.cl, x.l), at(p.cq, x.q)])];
    if (places.some(i => i == null)) continue;
    const sig = JSON.stringify([p.cl.key, p.cq.key, p.keys.map(c => at(p.cl, c)),
      p.pairs.map(x => `${x.op}:${at(p.cl, x.l)}=${at(p.cq, x.q)}`).sort()]);
    groups.set(sig, [...(groups.get(sig) ?? []), p]);
  }

  const swaps = new Map();
  for (const ps of groups.values()) {
    if (!ps.some(p => p.matched) || !ps.some(p => !p.matched)) continue;
    const lead = ps[0];
    // Each other's columns as the lead's: the same place in the same rows.
    const maps = ps.map(p => {
      const m = new Map();
      for (const [mine, theirs] of [[p.cl, lead.cl], [p.cq, lead.cq]]) {
        const by = new Map([...theirs.idxOf].map(([c, i]) => [i, c]));
        for (const [c, i] of mine.idxOf) if (by.has(i)) m.set(c, by.get(i));
      }
      return m;
    });
    if (ps.some((p, i) => p.conds.some(c => [...deepRefs(c)].some(x => !maps[i].has(x))))) continue;
    const hit = P.newCol('hit', 'int', { nn: true });
    const Q = P.projectAs(lead.Q, [...lead.Q.cols.map(c => ({ col: c, expr: P.ref(c) })), { col: hit, expr: one }]);
    const joined = P.join('left', lead.L, Q, P.and(lead.pairs.map(x => (x.op === 'eq' ? P.eq : P.key)(P.ref(x.l), P.ref(x.q)))));
    const counts = ps.map((p, i) => {
      const met = P.coalesce(P.and([P.notNull(P.ref(hit)), ...p.conds.map(c => subst(c, maps[i]))]), P.FALSE);
      const when = { k: 'case', w: [[p.matched ? met : P.not(met), one]], e: { k: 'lit', v: null, t: 'int', nn: false }, t: 'int', nn: false };
      return { name: 'n', fn: 'count_values', arg: when, extra: {}, t: 'int' };
    });
    const all = P.aggregate(joined, lead.r.keys.map((k, i) => ({ name: k.col.name, expr: P.ref(lead.keys[i]), lineage: k.col.lineage })), counts);
    ps.forEach((p, i) => {
      const copy = clone(all), rows = copy.rel, n = rows.cols[rows.keys.length + i];
      swaps.set(p.r, P.projectAs(P.select(rows, P.cmp('gt', P.ref(n), { k: 'lit', v: 0, t: 'int', nn: true })), [
        ...p.r.keys.map((k, j) => ({ col: k.col, expr: P.ref(rows.cols[j]) })),
        { col: p.r.aggs[0].col, expr: P.ref(n) },
      ]));
    });
  }
  if (!swaps.size) return root;
  const R = r => swaps.get(r) ?? mapScalars(mapKids(r, R), x => mapExists(x, R));
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}
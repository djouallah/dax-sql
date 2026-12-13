// Inlining: a definition read once is its relation where it is read (written once either way; a
// definition is for a relation read in several places). Its read becomes a projection of the
// relation to the read's columns, which renames.js drops. Reads in an EXISTS' relation count, and
// are rewritten, as the others.
import * as P from '../plan.js';
import { kids, mapKids, scalarsOf, mapScalars } from './decorrelate.js';

export function inline(root) {
  const defs = root.defs ?? [];
  // Collapse trivial alias definitions (`v2 AS (SELECT cols FROM v1)` or bare `shared(v1)`) so
  // every consumer references the underlying definition directly (no duplicate materialized CTEs).
  const aliasOf = new Map();
  for (const d of defs) {
    let r = d.rel;
    if (r.k === 'shared') {
      aliasOf.set(d, { def: r.def, map: new Map(r.cols.map((c, i) => [c, r.picks[i]])) });
    } else if (r.k === 'project' && r.src.k === 'shared' && r.items.every(i => i.expr.k === 'ref')) {
      const s = r.src;
      const sMap = new Map(s.cols.map((c, i) => [c, s.picks[i]]));
      if (r.items.every(i => sMap.has(i.expr.col))) {
        aliasOf.set(d, { def: s.def, map: new Map(r.items.map(i => [i.col, sMap.get(i.expr.col)])) });
      }
    }
  }
  const resolveAlias = (def, picks) => {
    let cur = def, curPicks = picks;
    const seen = new Set();
    while (aliasOf.has(cur) && !seen.has(cur)) {
      seen.add(cur);
      const a = aliasOf.get(cur);
      curPicks = curPicks.map(c => a.map.get(c) ?? c);
      cur = a.def;
    }
    return cur === def ? null : { def: cur, picks: curPicks };
  };
  if (aliasOf.size) {
    const D = r => {
      if (r.k === 'shared') {
        const res = resolveAlias(r.def, r.picks);
        if (res) return { ...r, def: res.def, picks: res.picks };
      }
      return mapScalars(mapKids(r, D), x => inExists(x, D));
    };
    for (const d of defs) if (!aliasOf.has(d)) d.rel = D(d.rel);
    root = { ...D(root), defs: defs.filter(d => !aliasOf.has(d)) };
  }
  const curDefs = root.defs ?? [];
  const reads = new Map();
  const count = r => {
    if (r.k === 'shared') reads.set(r.def, (reads.get(r.def) ?? 0) + 1);
    kids(r).forEach(count);
    for (const x of scalarsOf(r)) existsRels(x).forEach(count);
  };
  count(root);
  curDefs.forEach(d => count(d.rel));
  const once = new Set(curDefs.filter(d => reads.get(d) === 1));
  const dead = new Set(curDefs.filter(d => !reads.get(d)));
  if (!once.size && !dead.size) {
    curDefs.forEach((d, i) => { d.n = i + 1; });
    return root;
  }
  const I = r => {
    if (r.k === 'shared' && once.has(r.def)) {
      const rel = I(r.def.rel);
      return P.projectAs(rel, r.cols.map((c, i) => ({ col: c, expr: P.ref(r.picks[i]) })));
    }
    return mapScalars(mapKids(r, I), x => inExists(x, I, one));
  };
  // EXISTS of one row of values (a definition read once: whether a table has its blank row,
  // lower.js hasOrphans) where one of its values holds: that value (its relation is gone).
  const one = rel => {
    if (rel.k !== 'select' || rel.pred.k !== 'ref' || rel.src.k !== 'shared' || !once.has(rel.src.def)) return null;
    const d = rel.src.def.rel;
    if (d.k !== 'values' || d.rows.length !== 1) return null;
    const at = rel.src.cols.indexOf(rel.pred.col), j = at >= 0 ? d.cols.indexOf(rel.src.picks[at]) : -1;
    return j >= 0 ? inExists(d.rows[0][j], I, one) : null;
  };
  const kept = curDefs.filter(d => !once.has(d) && !dead.has(d));
  for (const d of kept) d.rel = I(d.rel);
  kept.forEach((d, i) => { d.n = i + 1; });
  return { ...I(root), defs: kept };
}

// The relations of a scalar's EXISTS.
function existsRels(x, out = []) {
  if (!x || typeof x !== 'object') return out;
  if (x.k === 'exists') { out.push(x.rel); return out; }
  if (x.k === 'case') { x.w.forEach(([c, v]) => { existsRels(c, out); existsRels(v, out); }); existsRels(x.e, out); return out; }
  if (Array.isArray(x.a)) x.a.forEach(y => existsRels(y, out));
  return out;
}
// A scalar with f applied to its EXISTS' relations (or an EXISTS as `whole` has it, when it does).
function inExists(x, f, whole = () => null) {
  if (!x || typeof x !== 'object') return x;
  if (x.k === 'exists') return whole(x.rel) ?? { ...x, rel: f(x.rel) };
  if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [inExists(c, f, whole), inExists(v, f, whole)]), e: inExists(x.e, f, whole) };
  if (Array.isArray(x.a)) return { ...x, a: x.a.map(y => inExists(y, f, whole)) };
  return x;
}

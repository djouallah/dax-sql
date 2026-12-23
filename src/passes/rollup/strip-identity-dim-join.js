import * as P from '../../plan.js';
import { mapKids, mapScalars, subst } from '../decorrelate.js';
import { hasExtraExpr, deepRefs, isOneSideKey, aggRefs } from './helpers.js';

// Strip redundant identity self-join on a dimension's unique PK (`(L ⋈_{d1.pk = fk} σ?(D)) ⋈_{d1.pk = d2.pk} D`
// where d2 only outputs d2.pk) and redundant `d1.pk IS NOT NULL` under `INNER JOIN ON d1.pk = fk`.
export function stripIdentityDimJoin(r, model) {
  if (!model) return r;
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const nonNullFromDimScan = (rel, col) => {
    if (rel.k === 'join' && rel.kind === 'inner' && rel.on?.k === 'pop' && rel.on.op === 'eq') {
      const [a, b] = rel.on.a;
      if ((a.k === 'ref' && a.col === col) || (b.k === 'ref' && b.col === col)) {
        const rightScan = rel.right.k === 'scan' ? rel.right : rel.right.k === 'select' && rel.right.src.k === 'scan' ? rel.right.src : null;
        if (rightScan && rightScan.cols.includes(col)) return true;
        if (rel.left.k === 'scan' && rel.left.cols.includes(col)) return true;
      }
      return nonNullFromDimScan(rel.left, col) || nonNullFromDimScan(rel.right, col);
    }
    return false;
  };
  const R = node => {
    let cur = mapScalars(mapKids(node, R), walkScalar);
    // Drop redundant `d.pk IS NOT NULL` filter on the right of `INNER JOIN ON d.pk = fk`.
    if (cur.k === 'join' && cur.kind === 'inner' && cur.on?.k === 'pop' && cur.on.op === 'eq'
      && cur.right.k === 'select' && cur.right.src.k === 'scan'
      && cur.right.pred.k === 'pop' && cur.right.pred.op === 'notnull' && cur.right.pred.a[0]?.k === 'ref') {
      const nnCol = cur.right.pred.a[0].col;
      const [a, b] = cur.on.a;
      if ((a.k === 'ref' && a.col === nnCol) || (b.k === 'ref' && b.col === nnCol)) {
        cur = P.join('inner', cur.left, cur.right.src, cur.on);
      }
    }
    // Drop redundant `INNER JOIN scan(D) d2 ON d1.pk = d2.pk` when d1 is already non-null from scan(D).
    if (cur.k === 'join' && cur.kind === 'inner' && cur.right.k === 'scan' && cur.right.cols.length === 1
      && cur.on?.k === 'pop' && cur.on.op === 'eq') {
      const d2 = cur.right.cols[0];
      const [a, b] = cur.on.a;
      const d1 = a.k === 'ref' && b.k === 'ref' ? (a.col === d2 ? b.col : b.col === d2 ? a.col : null) : null;
      if (d1 && d1.lineage && d1.lineage === d2.lineage && isOneSideKey(d2.lineage, model) && nonNullFromDimScan(cur.left, d1)) {
        cur = P.projectAs(cur.left, [
          ...cur.left.cols.map(c => ({ col: c, expr: P.ref(c) })),
          { col: d2, expr: P.ref(d1) },
        ]);
      }
    }
    // Push ref-only project over a join inside aggregate directly through so matchBinaryScanJoin
    // sees the bare join (only local refs in cur.src.src.cols, never outer correlated columns).
    if (cur.k === 'aggregate' && !cur.sets && cur.src.k === 'project' && cur.src.src.k === 'join'
      && cur.src.items.every(i => i.expr.k === 'ref' && cur.src.src.cols.includes(i.expr.col))) {
      const pMap = new Map(cur.src.items.map(i => [i.col, i.expr.col]));
      if (cur.keys.every(k => [...deepRefs(k.expr)].every(c => pMap.has(c)))
        && cur.aggs.every(a => !hasExtraExpr(a) && [...aggRefs(a)].every(c => pMap.has(c)))) {
        cur = {
          ...cur,
          src: cur.src.src,
          keys: cur.keys.map(k => ({ ...k, expr: subst(k.expr, pMap) })),
          aggs: cur.aggs.map(a => ({ ...a, arg: a.arg && subst(a.arg, pMap) })),
        };
      }
    }
    return cur;
  };
  for (const d of r.defs ?? []) d.rel = R(d.rel);
  return { ...r, src: R(r.src) };
}

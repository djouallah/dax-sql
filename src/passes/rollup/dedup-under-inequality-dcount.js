import * as P from '../../plan.js';
import { mapKids, mapScalars } from '../decorrelate.js';
import { hasInequality, DUP_INSENSITIVE } from './helpers.js';

export function dedupUnderInequalityDcount(root) {
  const canDedup = scan => scan.k === 'scan'
    && !scan.cols.some(c => c.lineage && (c.lineage.unique || scan.table.key === c.lineage))
    && scan.cols.length <= 4;
  const rewriteScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'pop' || x.k === 'op' || x.k === 'fn') return { ...x, a: x.a.map(rewriteScalar) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [rewriteScalar(c), rewriteScalar(v)]), e: rewriteScalar(x.e) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, rewriteScalar);
    if (r.k === 'aggregate' && r.aggs.length && r.aggs.some(a => a.fn === 'count_distinct')
      && r.aggs.every(a => DUP_INSENSITIVE.has(a.fn))) {
      // σ_{ineq}(π?(L × scan)) or L ⋈_{ineq} scan (or scan on left).
      if (r.src.k === 'select' && hasInequality(r.src.pred)) {
        const unwrapProj = n => (n.k === 'project' && n.items.every(i => i.expr.k === 'ref') ? { proj: n, join: n.src } : { proj: null, join: n });
        const { proj, join: j } = unwrapProj(r.src.src);
        if (j.k === 'join' && (j.kind === 'cross' || j.kind === 'inner')) {
          let nj = null;
          if (canDedup(j.right)) nj = { ...j, right: P.distinct(j.right) };
          else if (canDedup(j.left)) nj = { ...j, left: P.distinct(j.left) };
          if (nj) {
            const inner = proj ? { ...proj, src: nj } : nj;
            return { ...r, src: { ...r.src, src: inner } };
          }
        }
      }
      if (r.src.k === 'join' && r.src.kind === 'inner' && r.src.on && hasInequality(r.src.on)) {
        const j = r.src;
        if (canDedup(j.right)) return { ...r, src: { ...j, right: P.distinct(j.right) } };
        if (canDedup(j.left)) return { ...r, src: { ...j, left: P.distinct(j.left) } };
      }
    }
    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

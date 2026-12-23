import * as P from '../../plan.js';
import { mapKids, mapScalars, conjuncts } from '../decorrelate.js';

const NON_NULL_CALLS = new Set(['date_trunc_day', 'date_trunc_month', 'date_trunc_quarter', 'date_trunc_year']);

const STRICT_CMP = new Set(['eq', 'ne', 'lt', 'le', 'gt', 'ge']);

export function simplifyNullGuards(root) {
  const isNonNull = (x, nnCols, projExprs, depth = 0) => {
    if (!x || typeof x !== 'object') return false;
    if (x.k === 'lit') return x.v !== null && x.v !== undefined;
    if (x.k === 'ref') {
      if (x.nn === true || x.col?.nn === true || nnCols.has(x.col)) return true;
      if (depth < 4 && projExprs.has(x.col)) return isNonNull(projExprs.get(x.col), nnCols, projExprs, depth + 1);
      return false;
    }
    if (x.k === 'pop') {
      if (x.op === 'coalesce') return x.a.some(y => isNonNull(y, nnCols, projExprs, depth + 1));
      if (x.op === 'call' && NON_NULL_CALLS.has(x.name)) return x.a.every(y => isNonNull(y, nnCols, projExprs, depth + 1));
    }
    return false;
  };
  const simp = (x, nnCols, projExprs) => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') {
      return { ...x, w: x.w.map(([c, v]) => [simp(c, nnCols, projExprs), simp(v, nnCols, projExprs)]), e: simp(x.e, nnCols, projExprs) };
    }
    if (x.k !== 'pop') return Array.isArray(x.a) ? { ...x, a: x.a.map(y => simp(y, nnCols, projExprs)) } : x;
    const a = x.a.map(y => simp(y, nnCols, projExprs));
    if (x.op === 'coalesce' && a.length >= 2 && a[0].t === x.t && isNonNull(a[0], nnCols, projExprs)) return a[0];
    // Only fold IS NULL(a) when `a` is intrinsically non-null (not via nnCols, which would
    // self-cancel the very `NOT (col IS NULL)` conjunct that proved `col` non-null).
    if (x.op === 'isnull' && a.length === 1 && isNonNull(a[0], new Set(), projExprs)) return P.FALSE;
    if (x.op === 'not' && a.length === 1 && a[0].k === 'lit' && a[0].v !== null) return a[0].v ? P.FALSE : P.TRUE;
    if (x.op === 'or') {
      if (a.some(y => y.k === 'lit' && y.v === true)) return P.TRUE;
      const kept = a.filter(y => !(y.k === 'lit' && y.v === false));
      if (!kept.length) return P.FALSE;
      if (kept.length === 1) return kept[0];
      return { ...x, a: kept };
    }
    if (x.op === 'and') {
      if (a.some(y => y.k === 'lit' && y.v === false)) return P.FALSE;
      const kept = a.filter(y => !(y.k === 'lit' && y.v === true));
      if (!kept.length) return P.TRUE;
      if (kept.length === 1) return kept[0];
      return { ...x, a: kept };
    }
    return { ...x, a };
  };
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    if (r.k === 'select') {
      const projExprs = r.src.k === 'project' ? new Map(r.src.items.map(i => [i.col, i.expr])) : new Map();
      const nnCols = new Set();
      for (const c of conjuncts(r.pred)) {
        if (c.k === 'pop' && c.op === 'not' && c.a[0]?.k === 'pop' && c.a[0].op === 'isnull' && c.a[0].a[0]?.k === 'ref') nnCols.add(c.a[0].a[0].col);
        else if (c.k === 'pop' && c.op === 'notnull' && c.a[0]?.k === 'ref') nnCols.add(c.a[0].col);
        else if (c.k === 'pop' && STRICT_CMP.has(c.op)) {
          if (c.a[0]?.k === 'ref') nnCols.add(c.a[0].col);
          if (c.a[1]?.k === 'ref') nnCols.add(c.a[1].col);
        }
      }
      const pred = simp(r.pred, nnCols, projExprs);
      return pred === r.pred ? r : { ...r, pred };
    }
    return mapScalars(r, walkScalar);
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 1b. Functional-dependency join deferral -----------------------------------------------
// Push GROUP BY / DISTINCT below a many-to-one LEFT JOIN `L ⟕_{fk = d.pk} D` whenever `fk` is
// already among the grouping/distinct keys and no aggregate reads `D`: `fk` functionally
// determines every column of `D`, so grouping/deduplicating `L` first is exact for every
// aggregate (including COUNT(DISTINCT)) and reduces the join from |L| rows to |distinct fk| rows.

import * as P from '../../plan.js';
import { mapKids, mapScalars, free, refsOf, subst } from '../decorrelate.js';
import { clone } from '../clone.js';
import { hasExists, hasExtraExpr, hasInequality, isNullFlagExpr } from './helpers.js';

// --- 4c. Exact K1/K2 interval-bucket decomposition for inequality COUNT(DISTINCT k) (06) ---
// For `γ by G; COUNT(DISTINCT k) [, MAX(isNull(k))] (L ⋈_{ineq(attrs, L)} D)` where D = δ(scan(T, [k, attrs...]))
// and `ineq` reads only `attrs` and `L` (never `k`):
// Partition k into strictly disjoint K1 (keys appearing with exactly 1 attr-tuple in D, k NOT NULL)
// and K2 (keys with >1 attr-tuples in D, plus NULL).
//   - K1 is pre-aggregated by `attrs` (`COUNT(*) -> cnt`), collapsing 4.3M orders into ~30K (od, dd) pairs!
//   - K2 is filtered via semi-join on `k` (0 rows when k functionally determines attrs; exact otherwise).
// Total distinct count per group G = SUM(cnt over K1) + COUNT(DISTINCT k over K2) + MAX(isNull over K2),
// returning NULL iff neither K1 nor K2 has any matching row (matching DAX's exact blank semantics).
export function splitInequalityDcount(root) {
  const rewriteScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [rewriteScalar(c), rewriteScalar(v)]), e: rewriteScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(rewriteScalar) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, rewriteScalar);
    if (r.k !== 'aggregate' || !r.keys.length || !r.aggs.length || free(r).size) return r;
    const cd = r.aggs.find(a => a.fn === 'count_distinct' && a.arg?.k === 'ref' && !hasExtraExpr(a));
    if (!cd) return r;
    const kCol = cd.arg.col;
    const nf = r.aggs.find(a => a.fn === 'max' && isNullFlagExpr(a.arg, kCol) && !hasExtraExpr(a));
    if (r.aggs.length !== (nf ? 2 : 1)) return r;
    // Match `select(π?(join('cross'|'inner', L, D)), pred)` or `join('inner', L, D, on)` with inequality.
    let L = null, D = null, cond = null, keyExprs = r.keys, effK = kCol;
    if (r.src.k === 'select' && hasInequality(r.src.pred)) {
      let mid = r.src.src, pMap = null;
      if (mid.k === 'project' && mid.items.every(i => i.expr.k === 'ref')) {
        pMap = new Map(mid.items.map(i => [i.col, i.expr.col]));
        mid = mid.src;
      }
      if (mid.k === 'join' && (mid.kind === 'cross' || mid.kind === 'inner')) {
        const pred = pMap ? subst(r.src.pred, pMap) : r.src.pred;
        cond = mid.on ? P.and([mid.on, pred]) : pred;
        if (pMap) {
          keyExprs = r.keys.map(k => ({ ...k, expr: subst(k.expr, pMap) }));
          effK = pMap.get(kCol) ?? kCol;
        }
        if (mid.right.k === 'distinct' && mid.right.src.k === 'scan') { L = mid.left; D = mid.right; }
        else if (mid.left.k === 'distinct' && mid.left.src.k === 'scan') { L = mid.right; D = mid.left; }
      }
    } else if (r.src.k === 'join' && r.src.kind === 'inner' && r.src.on && hasInequality(r.src.on)) {
      const j = r.src;
      cond = j.on;
      if (j.right.k === 'distinct' && j.right.src.k === 'scan') { L = j.left; D = j.right; }
      else if (j.left.k === 'distinct' && j.left.src.k === 'scan') { L = j.right; D = j.left; }
    }
    if (!L || !D || !cond || hasExists(cond)) return r;
    if (!D.cols.includes(effK) || D.cols.length < 2 || D.cols.length > 4) return r;
    // Only keys from L, and condition must NOT reference effK (so predicate depends solely on attrs + L).
    const lSet = new Set(L.cols);
    if (!keyExprs.every(k => [...refsOf(k.expr)].every(c => lSet.has(c)))) return r;
    const condRefs = refsOf(cond);
    if (condRefs.has(effK)) return r;
    const attrs = D.cols.filter(c => c !== effK);
    if (!attrs.some(c => condRefs.has(c))) return r;
    // Every attribute type must support MIN (not string/bool/variant, e.g. date/datetime/int/double/decimal).
    if (!attrs.every(c => c.t === 'date' || c.t === 'datetime' || c.t === 'int' || c.t === 'double' || c.t === 'decimal')) return r;

    // 1. Per-key cardinality over D: `G_k = γ by k; COUNT(*) -> n, MIN(a1), MIN(a2)... (D)`
    const dForGk = clone(D);
    const gkKey = P.newCol(effK.name, effK.t, { lineage: effK.lineage });
    const gkN = P.newCol('_n', 'int', { nn: true });
    const gkAttrs = attrs.map(a => P.newCol(a.name, a.t, { lineage: a.lineage }));
    const gk = P.aggregate(
      dForGk.rel,
      [{ col: gkKey, expr: P.ref(dForGk.map.get(effK)) }],
      [
        { col: gkN, fn: 'count_star', arg: null, extra: {} },
        ...attrs.map((a, i) => ({ col: gkAttrs[i], fn: 'min', arg: P.ref(dForGk.map.get(a)), extra: { t: a.t } })),
      ],
    );

    // 2. K1 buckets: `B1 = γ by attrs; COUNT(*) -> cnt (σ (n = 1 ∧ k IS NOT NULL) (G_k))`
    const onePred = P.and([P.eq(P.ref(gkN), { k: 'lit', v: 1, t: 'int', nn: true }), P.notNull(P.ref(gkKey))]);
    const b1Keys = gkAttrs.map((a, i) => ({ col: P.newCol(attrs[i].name, attrs[i].t, { lineage: attrs[i].lineage }), expr: P.ref(a) }));
    const b1Cnt = P.newCol('_cnt', 'int', { nn: true });
    const b1 = P.aggregate(P.select(gk, onePred), b1Keys, [{ col: b1Cnt, fn: 'count_star', arg: null, extra: {} }]);

    // 3. K2 rows (multi-interval keys or NULL keys): `D2 = D ⋈_{k ≡ gk.k} σ(n > 1 ∨ k IS NULL)(G_k)`
    const gk2 = clone(gk);
    const gk2Key = gk2.map.get(gkKey), gk2N = gk2.map.get(gkN);
    const multiKeys = P.project(
      P.select(gk2.rel, P.or([P.cmp('gt', P.ref(gk2N), { k: 'lit', v: 1, t: 'int', nn: true }), P.isNull(P.ref(gk2Key))])),
      [{ name: 'mk', expr: P.ref(gk2Key), t: effK.t }],
    );
    const d2 = clone(D);
    const d2K = d2.map.get(effK);
    const multiRows = P.join('inner', d2.rel, multiKeys, P.key(P.ref(d2K), P.ref(multiKeys.cols[0])));

    // 4. Combine K1 buckets + K2 rows into a single UNION ALL and join ONCE against L, so L
    //    (which may contain expensive orphan checks on non-materializing engines) is evaluated once.
    const zero = { k: 'lit', v: 0, t: 'int', nn: true };
    const one = { k: 'lit', v: 1, t: 'int', nn: true };
    const u1 = P.project(b1, [
      ...b1Keys.map((bk, i) => ({ name: attrs[i].name, expr: P.ref(bk.col), t: attrs[i].t, lineage: attrs[i].lineage })),
      { name: '_w', expr: P.ref(b1Cnt), t: 'int', nn: true },
      { name: '_mk', expr: { k: 'lit', v: null, t: effK.t }, t: effK.t },
      { name: '_nl', expr: zero, t: 'int', nn: true },
    ]);
    const u2 = P.project(multiRows, [
      ...attrs.map(a => ({ name: a.name, expr: P.ref(d2.map.get(a)), t: a.t, lineage: a.lineage })),
      { name: '_w', expr: zero, t: 'int', nn: true },
      { name: '_mk', expr: P.ref(d2K), t: effK.t },
      { name: '_nl', expr: { k: 'case', w: [[P.isNull(P.ref(d2K)), one]], e: zero, t: 'int', nn: true }, t: 'int', nn: true },
    ]);
    const combined = P.union([u1, u2]);
    const uMap = new Map();
    attrs.forEach((a, i) => uMap.set(a, combined.cols[i]));
    const uW = combined.cols[attrs.length];
    const uMk = combined.cols[attrs.length + 1];
    const uNl = combined.cols[attrs.length + 2];

    const j = P.join('inner', L, combined, subst(cond, uMap));
    const gKeys = keyExprs.map(k => ({ col: P.newCol(k.col.name, k.col.t, { lineage: k.col.lineage }), expr: k.expr }));
    const s1Col = P.newCol('_s1', 'int');
    const s2Col = P.newCol('_s2', 'int');
    const m2Col = P.newCol('_m2', 'int');
    const g = P.aggregate(j, gKeys, [
      { col: s1Col, fn: 'sum', arg: P.ref(uW), extra: { t: 'int' } },
      { col: s2Col, fn: 'count_distinct', arg: P.ref(uMk), extra: {} },
      ...(nf ? [{ col: m2Col, fn: 'max', arg: P.ref(uNl), extra: { t: 'int' } }] : []),
    ]);
    const totalCd = { k: 'pop', op: 'add', a: [P.coalesce(P.ref(s1Col), zero), P.ref(s2Col)], t: 'int', nn: true };
    const outItems = [
      ...r.keys.map((k, i) => ({ col: k.col, expr: P.ref(gKeys[i].col) })),
      ...r.aggs.map(a => (a === cd ? { col: a.col, expr: totalCd } : { col: a.col, expr: P.ref(m2Col) })),
    ];
    return P.projectAs(g, outItems);
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 4b. Simplify range semi-/anti-joins over unique-keyed functional maps (07, 08) --------
// When unnesting `EXISTS (SELECT 1 FROM R WHERE R.k ≡ L.k ∧ cmp(R.bound, L.t))` (or NOT EXISTS)
// after `rangeDistinct` reduced R to a 1-row-per-key aggregate `γ by k; MIN/MAX(...) → bound`,
// unnest still materializes `M = δ(π(R ⋈_{cmp} T))` (~|R| × |T| rows) and joins M back to L.
// Whenever R is unique on k and T provably covers L's values of t, rewrite directly to:
//   semi-join  (L ⋈ M)                 -> L ⋈_{L.k ≡ R.k ∧ cmp(R.bound, L.t)} R
//   anti-join  (σ ¬(rows>0)(L ⟕ γ(M))) -> σ ¬COALESCE(_hit IS NOT NULL ∧ cmp(R.bound, L.t), FALSE)(L ⟕_{L.k ≡ R.k} (R, 1 AS _hit))

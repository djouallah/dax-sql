import * as P from '../../plan.js';
import { mapKids, mapScalars, conjuncts, refsOf, subst } from '../decorrelate.js';
import { canon } from '../fuse.js';
import { hasExists, hasInequality, isOneSideKey } from './helpers.js';

function uniqueOnKey(r, keyCol, model) {
  let cur = r, col = keyCol;
  for (;;) {
    if (cur.k === 'aggregate') return cur.keys.length === 1 && cur.keys[0].col === col;
    if (cur.k === 'shared') {
      const idx = cur.cols.indexOf(col);
      if (idx < 0) return false;
      col = cur.picks[idx];
      cur = cur.def.rel;
      continue;
    }
    if (cur.k === 'project') {
      const it = cur.items.find(i => i.col === col);
      if (!it || it.expr.k !== 'ref') return false;
      col = it.expr.col;
      cur = cur.src;
      continue;
    }
    if (cur.k === 'join' && cur.kind === 'left' && cur.right.k === 'scan' && cur.on?.k === 'pop' && cur.on.op === 'eq' && cur.left.cols.includes(col)) {
      const [a, b] = cur.on.a;
      const rightSet = new Set(cur.right.cols);
      if (a.k === 'ref' && b.k === 'ref') {
        const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
        if (dimRef && isOneSideKey(dimRef.col.lineage, model)) { cur = cur.left; continue; }
      }
    }
    return false;
  }
}

// Collect the canonical definition keys that produce `col` inside `rel` (tracking shared defs and
// LEFT JOINs to shared defs) so we can prove `T` covers every value `L` can hold for `lCols`.
function defSourcesOf(rel, targetCols) {
  const found = new Set();
  const walk = (r, want) => {
    if (!r || !want.size) return;
    if (r.k === 'shared') {
      if (r.cols.some(c => want.has(c))) {
        found.add(canon(r.def.rel, true).key);
        // Also record defs inside r.def.rel producing the picked columns (e.g. V2 = V1_keys ⟕ V1).
        const subWant = new Set();
        r.cols.forEach((c, i) => { if (want.has(c)) subWant.add(r.picks[i]); });
        walk(r.def.rel, subWant);
      }
      return;
    }
    if (r.k === 'project') {
      const next = new Set();
      for (const it of r.items) if (want.has(it.col)) for (const c of refsOf(it.expr)) next.add(c);
      walk(r.src, next);
      return;
    }
    if (r.k === 'distinct' || r.k === 'select') { walk(r.src, want); return; }
    if (r.k === 'join') {
      const lw = new Set([...want].filter(c => r.left.cols.includes(c)));
      const rw = new Set([...want].filter(c => r.right.cols.includes(c)));
      walk(r.left, lw);
      walk(r.right, rw);
    }
  };
  walk(rel, new Set(targetCols));
  return found;
}

function coversDomain(T, tCols, L, lCols) {
  const lDefs = defSourcesOf(L, lCols);
  if (!lDefs.size) return false;
  // Unwrap self-join `T1 ⋈_{a ≡ b} T2` over the same def (08 Returning's V4 ⋈ V4).
  const unwrapSelfJoin = x => {
    let cur = x;
    while (cur.k === 'distinct' || (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref'))) cur = cur.src;
    if (cur.k === 'join' && cur.kind === 'inner') {
      let l = cur.left, r = cur.right;
      while (l.k === 'project' && l.items.every(i => i.expr.k === 'ref')) l = l.src;
      while (r.k === 'project' && r.items.every(i => i.expr.k === 'ref')) r = r.src;
      if (l.k === 'shared' && r.k === 'shared' && canon(l.def.rel, true).key === canon(r.def.rel, true).key) return l;
    }
    return cur;
  };
  // Case 1: T is `shared(d)` (or self-join / ref-only project/distinct over it) and L gets `lCols` from the same def.
  const cur = unwrapSelfJoin(T);
  if (cur.k === 'shared' && lDefs.has(canon(cur.def.rel, true).key)) return true;
  // Case 2: T is `union([branch1, Values({NULL})])` (single col), where branch1 reads a def in `lDefs`.
  if (tCols.length === 1 && cur.k === 'union' && cur.srcs.length === 2) {
    const isNullVal = s => s.k === 'values' && s.rows.length === 1 && s.rows[0].length === 1 && s.rows[0][0].k === 'lit' && s.rows[0][0].v === null;
    const other = isNullVal(cur.srcs[0]) ? cur.srcs[1] : isNullVal(cur.srcs[1]) ? cur.srcs[0] : null;
    if (other) {
      let o = other;
      while (o.k === 'distinct' || (o.k === 'project' && o.items.every(i => i.expr.k === 'ref'))) o = o.src;
      if (o.k === 'shared') {
        const k = canon(o.def.rel, true).key;
        if (lDefs.has(k)) return true;
        // Unwrap single-projection defs like V3 = π min (V1).
        let inner = o.def.rel;
        while (inner.k === 'project' && inner.items.every(i => i.expr.k === 'ref')) inner = inner.src;
        if (inner.k === 'shared' && lDefs.has(canon(inner.def.rel, true).key)) return true;
      }
    }
  }
  return false;
}

// Unpack M = δ(π [...](R ⋈_{rangeOn} T)) (peeling nested δ / ref-only π wrappers).
function matchRangeMap(node, model) {
  let cur = node;
  const colToInner = new Map(node.cols.map(c => [c, c]));
  let sawDistinct = false;
  for (;;) {
    if (cur.k === 'distinct') { sawDistinct = true; cur = cur.src; continue; }
    if (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
      const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
      for (const [k, v] of colToInner) if (m.has(v)) colToInner.set(k, m.get(v));
      cur = cur.src;
      continue;
    }
    break;
  }
  if (!sawDistinct || cur.k !== 'join' || cur.kind !== 'inner' || !cur.on || hasExists(cur.on)) return null;
  if (!hasInequality(cur.on)) return null;
  // Determine which side is R (unique on a projected key col) and which side is T.
  for (const [Rside, Tside] of [[cur.left, cur.right], [cur.right, cur.left]]) {
    const rSet = new Set(Rside.cols), tSet = new Set(Tside.cols);
    const outR = [], outT = [];
    for (const [outCol, srcCol] of colToInner) {
      if (rSet.has(srcCol)) outR.push({ outCol, srcCol });
      else if (tSet.has(srcCol)) outT.push({ outCol, srcCol });
      else return null;
    }
    if (!outR.length || !outT.length) continue;
    const keyOut = outR.find(x => uniqueOnKey(Rside, x.srcCol, model));
    if (!keyOut) continue;
    // Every T column read in cur.on must be exposed via outT (or equated via key() inside Tside,
    // e.g. T1 ⋈_{t1 ≡ t2} T2, or a T-side column equated to an R-side column in cur.on that is in outR).
    const exposedT = new Map(outT.map(x => [x.srcCol, x.outCol]));
    const tEquiv = new Map(); // internal T col -> exposed T col (or exposed R col via cur.on)
    if (Tside.k === 'join' && Tside.kind === 'inner' && Tside.on) {
      for (const c of conjuncts(Tside.on)) {
        if (c.k === 'pop' && (c.op === 'key' || c.op === 'eq') && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
          const [a, b] = c.a;
          if (exposedT.has(a.col) && !exposedT.has(b.col)) tEquiv.set(b.col, a.col);
          else if (exposedT.has(b.col) && !exposedT.has(a.col)) tEquiv.set(a.col, b.col);
        }
      }
    }
    // Also check if cur.on has `T.c ≡ R.c'` where R.c' is exposed in outR (e.g. 08 Returning's V4.Continent ≡ Customer.Continent).
    const rToT = new Map();
    const outRSet = new Set(outR.map(x => x.srcCol));
    for (const c of conjuncts(cur.on)) {
      if (c.k === 'pop' && c.op === 'key' && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
        const [a, b] = c.a;
        if (tSet.has(a.col) && !exposedT.has(a.col) && outRSet.has(b.col)) rToT.set(a.col, b.col);
        else if (tSet.has(b.col) && !exposedT.has(b.col) && outRSet.has(a.col)) rToT.set(b.col, a.col);
      }
    }
    const onRefs = [...refsOf(cur.on)];
    if (!onRefs.every(c => rSet.has(c) || exposedT.has(c) || tEquiv.has(c) || rToT.has(c))) continue;
    // Strip redundant `T.c ≡ R.c'` conjuncts that are satisfied automatically when T covers R.c' (matched to L),
    // and substitute internal T aliases via tEquiv.
    const keptConds = conjuncts(cur.on).filter(c => {
      if (c.k === 'pop' && c.op === 'key' && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
        const [a, b] = c.a;
        if (rToT.get(a.col) === b.col || rToT.get(b.col) === a.col) return false;
      }
      return true;
    });
    if (!keptConds.length) continue;
    const normOn = tEquiv.size ? subst(P.and(keptConds), tEquiv) : P.and(keptConds);
    return { Rside, Tside, on: normOn, keyOut, outR, outT, exposedT };
  }
  return null;
}

export function simplifyFunctionalRangeJoin(root, model) {
  if (!model) return root;
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const parseKeyMatch = (on, lCols, rCols) => {
    const lSet = new Set(lCols), rSet = new Set(rCols);
    const map = new Map(); // rCol -> { lCol, op }
    for (const c of conjuncts(on)) {
      if (c.k !== 'pop' || (c.op !== 'key' && c.op !== 'eq') || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') return null;
      const [a, b] = c.a;
      if (lSet.has(a.col) && rSet.has(b.col)) map.set(b.col, { lCol: a.col, op: c.op });
      else if (rSet.has(a.col) && lSet.has(b.col)) map.set(a.col, { lCol: b.col, op: c.op });
      else return null;
    }
    return map;
  };

  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);

    // Case A (Semi-join / Returning): `L ⋈_{on} M` where M = δ(π(R ⋈_{range} T)).
    if (r.k === 'join' && r.kind === 'inner' && r.on) {
      const m = matchRangeMap(r.right, model);
      if (m) {
        const match = parseKeyMatch(r.on, r.left.cols, r.right.cols);
        if (match && match.size === r.right.cols.length) {
          const tCols = m.outT.map(x => x.srcCol);
          const lTCols = m.outT.map(x => match.get(x.outCol)?.lCol);
          if (lTCols.every(Boolean) && coversDomain(m.Tside, tCols, r.left, lTCols)) {
            const tToL = new Map(m.outT.map(x => [x.srcCol, match.get(x.outCol).lCol]));
            const subRange = subst(m.on, tToL);
            const rEqs = m.outR.map(x => {
              const { lCol, op } = match.get(x.outCol);
              return (op === 'eq' ? P.eq : P.key)(P.ref(lCol), P.ref(x.srcCol));
            });
            const joined = P.join('inner', r.left, m.Rside, P.and([...rEqs, subRange]));
            // Expose the exact columns r originally exposed (r.left.cols + r.right.cols) so parent refs stay valid.
            const outItems = [
              ...r.left.cols.map(c => ({ col: c, expr: P.ref(c) })),
              ...r.right.cols.map(c => {
                const ro = m.outR.find(x => x.outCol === c);
                if (ro) return { col: c, expr: P.ref(ro.srcCol) };
                return { col: c, expr: P.ref(match.get(c).lCol) };
              }),
            ];
            return P.projectAs(joined, outItems);
          }
        }
      }
    }

    // Case B (Anti-join / New): `σ ¬(rows > 0) (π [..., rows = COALESCE(cnt, 0)] (L ⟕_{on} γ_{keys; COUNT(*) → cnt}(M)))`
    if (r.k === 'select' && r.pred.k === 'pop' && r.pred.op === 'not'
      && r.pred.a[0]?.k === 'pop' && r.pred.a[0].op === 'gt'
      && r.pred.a[0].a[0]?.k === 'ref' && r.pred.a[0].a[1]?.k === 'lit' && r.pred.a[0].a[1].v === 0
      && r.src.k === 'project' && r.src.src.k === 'join' && r.src.src.kind === 'left') {
      const rowsCol = r.pred.a[0].a[0].col;
      const proj = r.src, j = proj.src, agg = j.right;
      const rowsItem = proj.items.find(i => i.col === rowsCol);
      if (agg.k === 'aggregate' && agg.aggs.length === 1 && agg.aggs[0].fn === 'count_star'
        && rowsItem?.expr.k === 'pop' && rowsItem.expr.op === 'coalesce'
        && rowsItem.expr.a[0]?.k === 'ref' && rowsItem.expr.a[0].col === agg.aggs[0].col
        && rowsItem.expr.a[1]?.k === 'lit' && rowsItem.expr.a[1].v === 0
        && agg.keys.every(k => k.expr.k === 'ref')
        && proj.items.every(i => i === rowsItem || (i.expr.k === 'ref' && j.left.cols.includes(i.expr.col)))) {
        const m = matchRangeMap(agg.src, model);
        if (m) {
          const match = parseKeyMatch(j.on, j.left.cols, agg.keys.map(k => k.col));
          if (match && match.size === agg.keys.length && agg.keys.length === agg.src.cols.length) {
            // Map agg key col -> M outCol -> match in L.
            const mToL = new Map();
            for (const k of agg.keys) mToL.set(k.expr.col, match.get(k.col));
            const tCols = m.outT.map(x => x.srcCol);
            const lTCols = m.outT.map(x => mToL.get(x.outCol)?.lCol);
            if (lTCols.every(Boolean) && coversDomain(m.Tside, tCols, j.left, lTCols)) {
              const tToL = new Map(m.outT.map(x => [x.srcCol, mToL.get(x.outCol).lCol]));
              const subRange = subst(m.on, tToL);
              const hitCol = P.newCol('_hit', 'int', { nn: true });
              const rWithHit = P.projectAs(m.Rside, [
                ...m.Rside.cols.map(c => ({ col: c, expr: P.ref(c) })),
                { col: hitCol, expr: { k: 'lit', v: 1, t: 'int', nn: true } },
              ]);
              const rEqs = m.outR.map(x => {
                const { lCol, op } = mToL.get(x.outCol);
                return (op === 'eq' ? P.eq : P.key)(P.ref(lCol), P.ref(x.srcCol));
              });
              const lj = P.join('left', j.left, rWithHit, P.and(rEqs));
              const matched = P.and([P.notNull(P.ref(hitCol)), subRange]);
              const filtered = P.select(lj, P.not(P.coalesce(matched, P.FALSE)));
              const outItems = proj.items.map(i => (i === rowsItem
                ? { col: rowsCol, expr: { k: 'lit', v: 0, t: 'int', nn: true } }
                : i));
              return P.projectAs(filtered, outItems);
            }
          }
        }
      }
    }

    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// --- 5. Relational algebra cleanup (PK distinct, stacked GROUP BY, FD join keys, dead 1-side LEFT JOIN) ---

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

const refsOnly = r => r.k === 'project' && r.items.every(i => i.expr.k === 'ref');

// Where the values of `cols`, read together from `rel`, come from: a signature (a definition's
// relation and the places of those columns in it) for each definition on the way down. Every tuple
// rel holds is one of each definition's, but for blanks a left join adds (`blanks`).
function originsOf(rel, cols, blanks = false, out = []) {
  if (cols.some(c => !c || !rel.cols.includes(c))) return out;
  if (rel.k === 'shared') {
    const picks = cols.map(c => rel.picks[rel.cols.indexOf(c)]);
    const def = canon(rel.def.rel, true);
    out.push({ sig: `${def.key}|${picks.map(c => def.cols.indexOf(c)).join(',')}`, blanks });
    return originsOf(rel.def.rel, picks, blanks, out);
  }
  if (rel.k === 'project') {
    const exprs = cols.map(c => rel.items.find(i => i.col === c).expr);
    return exprs.every(e => e.k === 'ref') ? originsOf(rel.src, exprs.map(e => e.col), blanks, out) : out;
  }
  if (rel.k === 'distinct' || rel.k === 'select') return originsOf(rel.src, cols, blanks, out);
  if (rel.k === 'join') {
    if (cols.every(c => rel.left.cols.includes(c))) return originsOf(rel.left, cols, blanks, out);
    if (cols.every(c => rel.right.cols.includes(c))) return originsOf(rel.right, cols, blanks || rel.kind === 'left', out);
  }
  return out;
}

// The definitions whose every tuple of `cols` is in T: T is a definition's rows, or those joined to
// themselves on the same columns, through projections of columns and distincts alone.
function heldBy(T, cols) {
  let cur = T;
  const out = new Set();
  for (;;) {
    if (cur.k === 'distinct') { cur = cur.src; continue; }
    if (refsOnly(cur)) {
      cols = cols.map(c => cur.items.find(i => i.col === c)?.expr.col);
      cur = cur.src;
      continue;
    }
    if (cur.k === 'join' && cur.kind === 'inner' && cur.on) {
      const side = r => {
        let s = r;
        let at = new Map(r.cols.map(c => [c, c]));
        while (refsOnly(s)) { const m = new Map(s.items.map(i => [i.col, i.expr.col])); at = new Map([...at].map(([c, v]) => [c, m.get(v)])); s = s.src; }
        return s.k === 'shared' ? { s, key: canon(s.def.rel, true).key, at: c => canon(s.def.rel, true).cols.indexOf(s.picks[s.cols.indexOf(at.get(c))]) } : null;
      };
      const l = side(cur.left), r = side(cur.right);
      if (!l || !r || l.key !== r.key) return out;
      const place = c => (cur.left.cols.includes(c) ? l.at(c) : cur.right.cols.includes(c) ? r.at(c) : -1);
      // A row joins itself: each condition a blank-safe equality of one column with itself.
      if (!conjuncts(cur.on).every(c => c.k === 'pop' && c.op === 'key' && c.a.every(x => x.k === 'ref') && place(c.a[0].col) >= 0 && place(c.a[0].col) === place(c.a[1].col))) return out;
      const places = cols.map(place);
      if (places.every(i => i >= 0)) out.add(`${l.key}|${places.join(',')}`);
      return out;
    }
    if (cur.k !== 'shared' || cols.some(c => !cur.cols.includes(c))) return out;
    const def = canon(cur.def.rel, true);
    cols = cols.map(c => cur.picks[cur.cols.indexOf(c)]);
    out.add(`${def.key}|${cols.map(c => def.cols.indexOf(c)).join(',')}`);
    cur = cur.def.rel;
  }
}

// Whether every tuple L holds in lCols is one T holds in tCols, column for column.
function coversDomain(T, tCols, L, lCols) {
  const origins = originsOf(L, lCols);
  if (!origins.length) return false;
  let cur = T, cols = tCols, blank = false;
  while (cur.k === 'distinct' || refsOnly(cur)) {
    if (cur.k === 'project') cols = cols.map(c => cur.items.find(i => i.col === c)?.expr.col);
    cur = cur.src;
  }
  // One column's values and a blank.
  if (cols.length === 1 && cur.k === 'union' && cur.srcs.length === 2) {
    const isBlank = s => s.k === 'values' && s.rows.length === 1 && s.rows[0].length === 1 && s.rows[0][0].k === 'lit' && s.rows[0][0].v === null;
    const at = cur.srcs.findIndex(s => !isBlank(s)), i = cur.cols.indexOf(cols[0]);
    if (at < 0 || !isBlank(cur.srcs[1 - at]) || i < 0) return false;
    cols = [cur.picks[at][i]];
    cur = cur.srcs[at];
    blank = true;
  }
  const held = heldBy(cur, cols);
  return origins.some(o => held.has(o.sig) && (blank || !o.blanks));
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

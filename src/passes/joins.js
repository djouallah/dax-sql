// Joins: a σ over a cross join (or an inner join) is the inner join on its condition, as
// decorrelation leaves one (D crossed with the rows, then matched on its values). Under a
// distinct, an inner join whose two sides meet on an inequality (OrderDate < YearStart) aggregates
// the range column to its MIN or MAX per key before the range join so rows do not fan out across
// every period before deduplication.
import * as P from '../plan.js';
import { mapKids, conjuncts, refsOf, existsOf, subst } from './decorrelate.js';

export function joins(root) {
  const J = r => {
    r = mapKids(r, J);
    if (r.k === 'select' && r.src.k === 'join' && (r.src.kind === 'cross' || r.src.kind === 'inner')) {
      const j = r.src;
      return P.join('inner', j.left, j.right, j.on ? P.and([j.on, r.pred]) : r.pred);
    }
    if (r.k === 'distinct') return rangeDistinct(r);
    return r;
  };
  for (const d of root.defs ?? []) d.rel = J(d.rel);
  return { ...root, src: J(root.src) };
}

const FLIP = { lt: 'gt', le: 'ge', gt: 'lt', ge: 'le' };

function rangeDistinct(r) {
  let top = r.src;
  const alias = new Map();
  const resolve = c => { while (alias.has(c)) c = alias.get(c); return c; };
  while (top.k === 'distinct' || (top.k === 'project' && top.items.every(i => i.expr.k === 'ref'))) {
    if (top.k === 'project') for (const i of top.items) if (i.col !== i.expr.col) alias.set(i.col, i.expr.col);
    top = top.src;
  }
  if (top.k !== 'join' || (top.kind !== 'inner' && top.kind !== 'cross')) return r;
  const leaves = [], rawConds = [];
  const collect = n => {
    while (n.k === 'distinct' && n.cols.every(c => c.t !== 'string' || c.lineage)) n = n.src;
    if (n.k === 'project' && n.items.every(i => i.expr.k === 'ref')) {
      for (const i of n.items) if (i.col !== i.expr.col) alias.set(i.col, i.expr.col);
      collect(n.src);
      return;
    }
    if (n.k === 'join' && (n.kind === 'inner' || n.kind === 'cross')) {
      collect(n.left);
      collect(n.right);
      if (n.on) rawConds.push(...conjuncts(n.on));
      return;
    }
    leaves.push(n);
  };
  collect(top);
  if (leaves.length < 2 || leaves.length > 8) return r;
  // Already pre-aggregated on one side of the range join: do not re-aggregate the opposite side.
  if (leaves.some(l => l.k === 'aggregate')) return r;
  const leafOf = new Map();
  leaves.forEach((l, idx) => l.cols.forEach(c => leafOf.set(c, idx)));
  const outSrc = r.cols.map(resolve);
  if (outSrc.some(c => !leafOf.has(c))) return r;
  const remapMap = new Map([...alias.keys()].map(c => [c, resolve(c)]));
  const conds = rawConds.map(c => (remapMap.size ? subst(c, remapMap) : c)).filter(c => !(c.k === 'lit' && c.v === true));
  for (const c of conds) if ([...refsOf(c)].some(col => !leafOf.has(col))) return r;

  const equi = c => {
    const ok = (c.k === 'pop' && (c.op === 'eq' || c.op === 'key')) || (c.k === 'op' && c.op === 'eqs');
    if (!ok || existsOf(c).length) return null;
    const [x, y] = c.a, rx = refsOf(x), ry = refsOf(y);
    return rx.size && ry.size ? [rx, ry] : null;
  };
  const connected = (idxs, cs) => {
    if (idxs.length <= 1) return true;
    const set = new Set(idxs), seen = new Set([idxs[0]]), q = [idxs[0]];
    const touch = cs.map(c => [...new Set([...refsOf(c)].map(col => leafOf.get(col)).filter(i => set.has(i)))]);
    while (q.length) {
      const u = q.pop();
      for (const t of touch) if (t.includes(u)) for (const v of t) if (!seen.has(v)) { seen.add(v); q.push(v); }
    }
    return seen.size === idxs.length;
  };

  let best = null;
  for (let ri = 0; ri < conds.length; ri++) {
    const rc = conds[ri];
    if (rc.k !== 'pop' || !FLIP[rc.op] || existsOf(rc).length) continue;
    for (const side of [0, 1]) {
      const fA = rc.a[side], gB = rc.a[1 - side], effOp = side === 0 ? rc.op : FLIP[rc.op];
      if (!fA.t || fA.t === 'string' || fA.t === 'bool' || fA.t === 'blank') continue;
      const rF = refsOf(fA), rG = refsOf(gB);
      if (!rF.size || !rG.size) continue;
      const seedA = new Set([...rF].map(c => leafOf.get(c))), seedB = new Set([...rG].map(c => leafOf.get(c)));
      if ([...seedA].some(i => seedB.has(i))) continue;
      const total = 1 << leaves.length;
      for (let mask = 1; mask < total - 1; mask++) {
        if ([...seedA].some(i => !(mask & (1 << i))) || [...seedB].some(i => mask & (1 << i))) continue;
        const A = [], B = [];
        for (let i = 0; i < leaves.length; i++) (mask & (1 << i) ? A : B).push(i);
        if (best && A.length <= best.A.length) continue;
        if (A.length === 1 && leaves[A[0]].k === 'aggregate') continue;
        const setA = new Set(A), condA = [], condB = [], cross = [];
        let ok = true;
        for (let ci = 0; ci < conds.length; ci++) {
          if (ci === ri) continue;
          const c = conds[ci], ls = [...new Set([...refsOf(c)].map(col => leafOf.get(col)))];
          const inA = ls.some(i => setA.has(i)), inB = ls.some(i => !setA.has(i));
          if (inA && inB) {
            const eq = equi(c);
            if (!eq) { ok = false; break; }
            const [rx, ry] = eq;
            const xA = [...rx].every(col => setA.has(leafOf.get(col))) && [...ry].every(col => !setA.has(leafOf.get(col)));
            const yA = !xA && [...ry].every(col => setA.has(leafOf.get(col))) && [...rx].every(col => !setA.has(leafOf.get(col)));
            if (!xA && !yA) { ok = false; break; }
            cross.push(c);
          } else if (inA) condA.push(c);
          else condB.push(c);
        }
        if (!ok || !connected(A, condA) || !connected(B, condB)) continue;
        const kSet = new Set();
        for (const c of outSrc) if (setA.has(leafOf.get(c))) kSet.add(c);
        for (const c of cross) for (const col of refsOf(c)) if (setA.has(leafOf.get(col))) kSet.add(col);
        if (!kSet.size || [...rF].some(col => kSet.has(col))) continue;
        if ([...kSet].some(col => col.t === 'string' && !col.lineage)) continue;
        if (!A.some(idx => [...kSet].every(col => leaves[idx].cols.includes(col)))) continue;
        best = { ri, rc, side, fA, gB, aggFn: effOp === 'lt' || effOp === 'le' ? 'min' : 'max', A, B, condA, condB, cross, kList: [...kSet] };
      }
    }
  }
  if (!best) return r;

  const buildJoin = (idxs, cs) => {
    const rem = cs.slice();
    const takeFor = set => {
      const hit = [], rest = [];
      for (const c of rem) ([...refsOf(c)].every(col => set.has(leafOf.get(col))) ? hit : rest).push(c);
      rem.length = 0; rem.push(...rest);
      return hit;
    };
    const have = new Set([idxs[0]]);
    const p0 = takeFor(have);
    let cur = p0.length ? P.select(leaves[idxs[0]], P.and(p0)) : leaves[idxs[0]];
    const left = idxs.slice(1);
    while (left.length) {
      let pick = left.findIndex(idx => rem.some(c => {
        const ls = [...refsOf(c)].map(col => leafOf.get(col));
        return ls.includes(idx) && ls.some(i => have.has(i)) && ls.every(i => i === idx || have.has(i));
      }));
      if (pick < 0) pick = 0;
      const [idx] = left.splice(pick, 1);
      const own = takeFor(new Set([idx]));
      const rhs = own.length ? P.select(leaves[idx], P.and(own)) : leaves[idx];
      have.add(idx);
      const on = takeFor(have);
      cur = on.length ? P.join('inner', cur, rhs, P.and(on)) : P.join('cross', cur, rhs);
    }
    return rem.length ? P.select(cur, P.and(rem)) : cur;
  };

  const relA = buildJoin(best.A, best.condA);
  const boundCol = P.newCol('bound', best.fA.t);
  const aggA = P.aggregate(
    relA,
    best.kList.map(c => ({ name: c.name, expr: P.ref(c), lineage: c.lineage })),
    [{ col: boundCol, fn: best.aggFn, arg: best.fA, extra: { t: best.fA.t } }],
  );
  const mapA = new Map(best.kList.map((c, i) => [c, aggA.keys[i].col]));
  const relB = buildJoin(best.B, best.condB);
  const rangeCond = best.side === 0 ? P.cmp(best.rc.op, P.ref(boundCol), best.gB) : P.cmp(best.rc.op, best.gB, P.ref(boundCol));
  const joined = P.join('inner', aggA, relB, P.and([...best.cross.map(c => subst(c, mapA)), rangeCond]));
  return P.distinct(P.projectAs(joined, r.cols.map((col, i) => ({ col, expr: P.ref(mapA.get(outSrc[i]) ?? outSrc[i]) }))));
}


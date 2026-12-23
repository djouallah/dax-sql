import * as P from '../../plan.js';
import { mapKids, mapScalars, conjuncts } from '../decorrelate.js';
import { hasExtraExpr, deepRefs, isOneSideKey, aggRefs } from './helpers.js';

// Extract dimension lookups available on a relation `r`:
// Map<table, Array<{ keyCol, viaLeftJoin, attrs: Map<lineage, col> }>>
function dimLookups(r, model, memo = new WeakMap()) {
  if (!r || !model) return new Map();
  if (memo.has(r)) return memo.get(r);
  const out = new Map();
  const add = (table, entry) => {
    const list = out.get(table) ?? [];
    list.push(entry);
    out.set(table, list);
  };
  if (r.k === 'scan') {
    const pk = r.cols.find(c => c.lineage && isOneSideKey(c.lineage, model));
    if (pk) {
      const attrs = new Map();
      for (const c of r.cols) if (c.lineage && c !== pk) attrs.set(c.lineage, c);
      add(r.table, { keyCol: pk, viaLeftJoin: false, attrs });
    }
    memo.set(r, out);
    return out;
  }
  if (r.k === 'distinct' || r.k === 'select') {
    const res = dimLookups(r.src, model, memo);
    memo.set(r, res);
    return res;
  }
  if (r.k === 'shared') {
    const inner = dimLookups(r.def.rel, model, memo);
    const colMap = new Map();
    r.cols.forEach((c, i) => colMap.set(r.picks[i], c));
    for (const [tb, list] of inner) {
      for (const e of list) {
        const nk = colMap.get(e.keyCol);
        if (!nk) continue;
        const attrs = new Map();
        for (const [lin, c] of e.attrs) if (colMap.has(c)) attrs.set(lin, colMap.get(c));
        if (attrs.size) add(tb, { keyCol: nk, viaLeftJoin: e.viaLeftJoin, attrs });
      }
    }
    memo.set(r, out);
    return out;
  }
  if (r.k === 'aggregate' && !r.sets) {
    const inner = dimLookups(r.src, model, memo);
    const colMap = new Map();
    for (const k of r.keys) if (k.expr.k === 'ref') colMap.set(k.expr.col, k.col);
    for (const [tb, list] of inner) {
      for (const e of list) {
        const nk = colMap.get(e.keyCol);
        if (!nk) continue;
        const attrs = new Map();
        for (const [lin, c] of e.attrs) if (colMap.has(c)) attrs.set(lin, colMap.get(c));
        if (attrs.size) add(tb, { keyCol: nk, viaLeftJoin: e.viaLeftJoin, attrs });
      }
    }
    memo.set(r, out);
    return out;
  }
  if (r.k === 'project') {
    const inner = dimLookups(r.src, model, memo);
    const colMap = new Map();
    for (const it of r.items) if (it.expr.k === 'ref') colMap.set(it.expr.col, it.col);
    for (const [tb, list] of inner) {
      for (const e of list) {
        const nk = colMap.get(e.keyCol);
        if (!nk) continue;
        const attrs = new Map();
        for (const [lin, c] of e.attrs) if (colMap.has(c)) attrs.set(lin, colMap.get(c));
        if (attrs.size) add(tb, { keyCol: nk, viaLeftJoin: e.viaLeftJoin, attrs });
      }
    }
    memo.set(r, out);
    return out;
  }
  if (r.k === 'join') {
    for (const [tb, list] of dimLookups(r.left, model, memo)) for (const e of list) add(tb, e);
    if (r.kind === 'left' && r.right.k === 'scan' && r.on?.k === 'pop' && r.on.op === 'eq') {
      const [a, b] = r.on.a;
      const rightSet = new Set(r.right.cols);
      if (a.k === 'ref' && b.k === 'ref') {
        const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
        const fkRef = dimRef === a ? b : a;
        if (dimRef && !rightSet.has(fkRef.col) && isOneSideKey(dimRef.col.lineage, model)) {
          const attrs = new Map();
          for (const c of r.right.cols) if (c.lineage && c !== dimRef.col) attrs.set(c.lineage, c);
          if (attrs.size) {
            add(r.right.table, { keyCol: fkRef.col, viaLeftJoin: true, attrs });
            add(r.right.table, { keyCol: dimRef.col, viaLeftJoin: true, attrs });
          }
        }
      }
    } else if (r.kind === 'inner') {
      for (const [tb, list] of dimLookups(r.right, model, memo)) for (const e of list) add(tb, e);
    }
  }
  memo.set(r, out);
  return out;
}

export function simplifyRelAlgebra(root, model) {
  if (!model) return root;
  const lookMemo = new WeakMap();
  const walkScalar = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(c), walkScalar(v)]), e: walkScalar(x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(walkScalar) };
    return x;
  };
  const R = r => {
    r = mapKids(r, R);
    r = mapScalars(r, walkScalar);

    // 5a. Drop DISTINCT directly over a table scan (or ref-only projection of a scan) containing a unique/PK col.
    if (r.k === 'distinct') {
      if (r.src.k === 'scan' && r.src.cols.some(c => c.lineage && isOneSideKey(c.lineage, model))) return r.src;
      if (r.src.k === 'project' && r.src.src.k === 'scan'
        && r.src.items.every(i => i.expr.k === 'ref')
        && r.src.items.some(i => i.expr.col.lineage && isOneSideKey(i.expr.col.lineage, model))) return r.src;
    }

    // 5b. Collapse stacked identical-key GROUP BY: γ_{K; SUM/MIN/MAX(a)}(γ_{K; a}(R)) -> π(γ_{K; a}(R)).
    if (r.k === 'aggregate' && r.keys.length && r.keys.every(k => k.expr.k === 'ref')) {
      let cur = r.src;
      const resolve = c => {
        let x = c;
        for (const m of maps) x = m.get(x) ?? x;
        return x;
      };
      const maps = [];
      while (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
        maps.push(new Map(cur.items.map(i => [i.col, i.expr.col])));
        cur = cur.src;
      }
      let innerKeySet = null, innerAggCols = null;
      if (cur.k === 'aggregate' && cur.keys.length === r.keys.length) {
        innerKeySet = new Set(cur.keys.map(k => k.col));
        innerAggCols = new Set(cur.aggs.map(a => a.col));
      } else if (cur.k === 'shared' && cur.def.rel.k === 'aggregate' && cur.def.rel.keys.length === r.keys.length) {
        const defAgg = cur.def.rel;
        const dKeys = new Set(defAgg.keys.map(k => k.col));
        const dAggs = new Set(defAgg.aggs.map(a => a.col));
        innerKeySet = new Set();
        innerAggCols = new Set();
        cur.cols.forEach((c, i) => {
          if (dKeys.has(cur.picks[i])) innerKeySet.add(c);
          if (dAggs.has(cur.picks[i])) innerAggCols.add(c);
        });
      }
      if (innerKeySet && innerKeySet.size === r.keys.length) {
        const mappedKeys = r.keys.map(k => resolve(k.expr.col));
        const sameKeys = mappedKeys.every(c => innerKeySet.has(c)) && new Set(mappedKeys).size === r.keys.length;
        const passAggs = r.aggs.every(a => (a.fn === 'sum' || a.fn === 'min' || a.fn === 'max')
          && !hasExtraExpr(a) && a.arg?.k === 'ref' && innerAggCols.has(resolve(a.arg.col)));
        if (sameKeys && passAggs) {
          const items = [
            ...r.keys.map((k, i) => ({ col: k.col, expr: P.ref(mappedKeys[i]) })),
            ...r.aggs.map(a => ({ col: a.col, expr: P.ref(resolve(a.arg.col)) })),
          ];
          return P.projectAs(cur, items);
        }
      }
    }

    // 5c. Prune functionally-dependent redundant join conjuncts (e.g. L.CustomerKey = R.CustomerKey
    // AND L.Continent ≡ R.Continent -> L.CustomerKey = R.CustomerKey).
    if (r.k === 'join' && (r.kind === 'left' || r.kind === 'inner') && r.on) {
      const cs = conjuncts(r.on);
      if (cs.length >= 2) {
        const Lset = new Set(r.left.cols), Rset = new Set(r.right.cols);
        const eqPairs = new Map(); // lCol -> Map<rCol, op>
        const addEq = (lc, rc, op) => {
          let m = eqPairs.get(lc);
          if (!m) { m = new Map(); eqPairs.set(lc, m); }
          if (op === 'eq' || !m.has(rc)) m.set(rc, op);
        };
        for (const c of cs) {
          if (c.k === 'pop' && (c.op === 'eq' || c.op === 'key') && c.a[0]?.k === 'ref' && c.a[1]?.k === 'ref') {
            const [a, b] = c.a;
            if (Lset.has(a.col) && Rset.has(b.col)) addEq(a.col, b.col, c.op);
            else if (Rset.has(a.col) && Lset.has(b.col)) addEq(b.col, a.col, c.op);
          }
        }
        if (eqPairs.size) {
          const lLook = dimLookups(r.left, model, lookMemo), rLook = dimLookups(r.right, model, lookMemo);
          const simplifyConjunct = c => {
            if (c.k !== 'pop' || c.op !== 'key' || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') return { kind: 'keep', c };
            const [a, b] = c.a;
            const [lc, rc] = Lset.has(a.col) && Rset.has(b.col) ? [a.col, b.col]
              : Rset.has(a.col) && Lset.has(b.col) ? [b.col, a.col] : [null, null];
            if (!lc || !lc.lineage || lc.lineage !== rc.lineage) return { kind: 'keep', c };
            const lList = lLook.get(lc.lineage.table), rList = rLook.get(lc.lineage.table);
            if (!lList || !rList) return { kind: 'keep', c };
            for (const le of lList) {
              if (le.attrs.get(lc.lineage) !== lc) continue;
              const rm = eqPairs.get(le.keyCol);
              if (!rm) continue;
              for (const re of rList) {
                if (re.attrs.get(rc.lineage) !== rc) continue;
                const op = rm.get(re.keyCol);
                if (!op) continue;
                if (op === 'eq' || le.viaLeftJoin === re.viaLeftJoin) return { kind: 'drop' };
                // Direct scan(D) joined via key≡ to LEFT JOIN scan(D): when pk IS NOT NULL both
                // matched the same unique row of D (attr≡ is true); when pk IS NULL the LEFT JOIN
                // side's attr is NULL so attr≡ simplifies to `(pk IS NOT NULL OR scanAttr IS NULL)`.
                if (!le.viaLeftJoin && re.viaLeftJoin) {
                  return { kind: 'guard', side: 'left', guard: P.or([P.notNull(P.ref(le.keyCol)), P.isNull(P.ref(lc))]) };
                }
                if (le.viaLeftJoin && !re.viaLeftJoin) {
                  return { kind: 'guard', side: 'right', guard: P.or([P.notNull(P.ref(re.keyCol)), P.isNull(P.ref(rc))]) };
                }
              }
            }
            return { kind: 'keep', c };
          };
          let changed = false;
          const kept = [], leftGuards = [], rightGuards = [];
          for (const c of cs) {
            const s = simplifyConjunct(c);
            if (s.kind === 'keep') kept.push(s.c);
            else if (s.kind === 'drop') changed = true;
            else if (s.kind === 'guard') {
              changed = true;
              if (r.kind === 'inner') kept.push(s.guard);
              else if (s.side === 'left') leftGuards.push(s.guard);
              else rightGuards.push(s.guard);
            }
          }
          if (changed && (kept.length || leftGuards.length || rightGuards.length)) {
            let left = r.left, right = r.right;
            // On LEFT JOIN, avoid putting a non-equi OR predicate in ON (forces nested-loop joins
            // on engines like Polars): project a boolean eligibility key on L/R and match via `key`
            // (IS NOT DISTINCT FROM) so every engine keeps a pure hash LEFT JOIN.
            if (leftGuards.length) {
              const lOk = P.newCol('ok', 'bool'), rOk = P.newCol('ok', 'bool');
              left = P.projectAs(left, [...left.cols.map(c => ({ col: c, expr: P.ref(c) })), { col: lOk, expr: P.and(leftGuards) }]);
              right = P.projectAs(right, [...right.cols.map(c => ({ col: c, expr: P.ref(c) })), { col: rOk, expr: { k: 'lit', v: true, t: 'bool' } }]);
              kept.push(P.key(P.ref(lOk), P.ref(rOk)));
            }
            if (rightGuards.length) {
              const lOk = P.newCol('ok', 'bool'), rOk = P.newCol('ok', 'bool');
              left = P.projectAs(left, [...left.cols.map(c => ({ col: c, expr: P.ref(c) })), { col: lOk, expr: { k: 'lit', v: true, t: 'bool' } }]);
              right = P.projectAs(right, [...right.cols.map(c => ({ col: c, expr: P.ref(c) })), { col: rOk, expr: P.and(rightGuards) }]);
              kept.push(P.key(P.ref(lOk), P.ref(rOk)));
            }
            if (kept.length) return { ...r, left, right, on: P.and(kept), cols: [...left.cols, ...right.cols] };
          }
        }
      }
    }

    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  let out = { ...root, src: R(root.src) };

  // 5d. Drop unused row-preserving many-to-one LEFT JOINs to dimension scans (`fk = D.pk`, D unreferenced),
  // and drop unused functionally-dependent grouping keys (`GROUP BY d.pk, d.attr` when `d.attr` is unused).
  const dropDead = (rel, want, defNeeds, keepTopRoot = false) => {
    const union = (...sets) => { const s = new Set(); for (const x of sets) for (const v of x) s.add(v); return s; };
    const needDef = (d, c) => { let s = defNeeds.get(d); if (!s) { s = new Set(); defNeeds.set(d, s); } s.add(c); };
    const S = x => {
      if (!x || typeof x !== 'object') return x;
      if (x.k === 'exists') return { ...x, rel: N(x.rel, new Set(), false) };
      if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [S(c), S(v)]), e: S(x.e) };
      if (Array.isArray(x.a)) return { ...x, a: x.a.map(S) };
      return x;
    };
    const N = (r, w, keepTop = false) => {
      switch (r.k) {
        case 'select': {
          const src = N(r.src, union(w, deepRefs(r.pred)));
          return { ...r, src, pred: S(r.pred), cols: src.cols };
        }
        case 'project': {
          let items = r.items.filter(i => w.has(i.col));
          if (!items.length && r.items.length) items = [r.items[0]];
          const src = N(r.src, union(...items.map(i => deepRefs(i.expr))));
          return { ...r, src, items: items.map(i => ({ ...i, expr: S(i.expr) })), cols: items.map(i => i.col) };
        }
        case 'distinct': {
          if (!keepTop && r.src.k === 'project' && r.src.items.length >= 2) {
            const look = dimLookups(r.src.src, model, lookMemo);
            if (look.size) {
              const keptRefs = new Set();
              for (const it of r.src.items) if (w.has(it.col) && it.expr.k === 'ref') keptRefs.add(it.expr.col);
              const isFdByKept = it => {
                if (w.has(it.col) || it.expr.k !== 'ref' || !it.expr.col.lineage) return false;
                const list = look.get(it.expr.col.lineage.table);
                return Boolean(list?.some(e => keptRefs.has(e.keyCol) && e.attrs.get(it.expr.col.lineage) === it.expr.col));
              };
              const next = r.src.items.filter(it => !isFdByKept(it));
              if (next.length && next.length < r.src.items.length) {
                const innerSrc = N(r.src.src, union(...next.map(i => deepRefs(i.expr))), false);
                const proj = { ...r.src, src: innerSrc, items: next.map(i => ({ ...i, expr: S(i.expr) })), cols: next.map(i => i.col) };
                return { ...r, src: proj, cols: proj.cols };
              }
            }
          }
          const src = N(r.src, new Set(r.src.cols), false);
          return { ...r, src, cols: src.cols };
        }
        case 'aggregate': {
          let keys = r.keys;
          if (!r.sets && !keepTop && keys.length >= 2) {
            const look = dimLookups(r.src, model, lookMemo);
            if (look.size) {
              const keptRefs = new Set();
              for (const k of keys) if (w.has(k.col) && k.expr.k === 'ref') keptRefs.add(k.expr.col);
              const isFdByKept = k => {
                if (w.has(k.col) || k.expr.k !== 'ref' || !k.expr.col.lineage) return false;
                const list = look.get(k.expr.col.lineage.table);
                return Boolean(list?.some(e => keptRefs.has(e.keyCol) && e.attrs.get(k.expr.col.lineage) === k.expr.col));
              };
              const next = keys.filter(k => !isFdByKept(k));
              if (next.length && next.length < keys.length) keys = next;
            }
          }
          const src = N(r.src, union(...keys.map(k => deepRefs(k.expr)), ...r.aggs.map(aggRefs)), false);
          return { ...r, src, keys: keys.map(k => ({ ...k, expr: S(k.expr) })), aggs: r.aggs.map(a => ({ ...a, arg: a.arg && S(a.arg) })), cols: [...keys.map(k => k.col), ...r.aggs.map(a => a.col)] };
        }
        case 'join': {
          if (r.kind === 'left' && r.right.k === 'scan' && r.on?.k === 'pop' && r.on.op === 'eq'
            && !r.right.cols.some(c => w.has(c))) {
            const [a, b] = r.on.a;
            const rightSet = new Set(r.right.cols);
            if (a.k === 'ref' && b.k === 'ref') {
              const dimRef = rightSet.has(a.col) ? a : rightSet.has(b.col) ? b : null;
              if (dimRef && isOneSideKey(dimRef.col.lineage, model)) return N(r.left, w);
            }
          }
          const on = r.on ? deepRefs(r.on) : new Set();
          const left = N(r.left, union(w, on)), right = N(r.right, union(w, on));
          return { ...r, left, right, on: r.on && S(r.on), cols: [...left.cols, ...right.cols] };
        }
        case 'union': {
          const srcs = r.srcs.map((s, k) => N(s, new Set(r.picks[k])));
          return { ...r, srcs };
        }
        case 'window': {
          const src = N(r.src, union(w, ...r.part.map(p => deepRefs(p)), ...r.fns.flatMap(f => [...(f.a ?? []).map(x => deepRefs(x)), ...f.order.map(o => deepRefs(o.expr))])));
          return { ...r, src, part: r.part.map(S), fns: r.fns.map(f => ({ ...f, ...(f.a ? { a: f.a.map(S) } : {}), order: f.order.map(o => ({ ...o, expr: S(o.expr) })) })), cols: [...src.cols, ...r.fns.map(f => f.col)] };
        }
        case 'shared': {
          for (const c of r.picks) needDef(r.def, c);
          return r;
        }
        case 'series': return r.src ? { ...r, src: N(r.src, union(deepRefs(r.start), deepRefs(r.end), deepRefs(r.step))) } : r;
        case 'output': {
          const src = N(r.src, union(...r.items.map(i => deepRefs(i.expr)), ...r.order.map(o => deepRefs(o.expr))));
          return { ...r, src, items: r.items.map(i => ({ ...i, expr: S(i.expr) })), order: r.order.map(o => ({ ...o, expr: S(o.expr) })) };
        }
      }
      return r;
    };
    return N(rel, want, keepTopRoot);
  };
  const defNeeds = new Map();
  const top = dropDead(out, new Set(), defNeeds, false);
  const defs = out.defs ?? [];
  for (let i = defs.length - 1; i >= 0; i--) {
    const d = defs[i];
    if (defNeeds.has(d)) d.rel = dropDead(d.rel, defNeeds.get(d), defNeeds, true);
  }
  const cleaned = { ...top, defs };
  // Re-run collapse/prune once after dead 1-side LEFT JOIN removal exposes stacked GROUP BYs (20, 47).
  for (const d of cleaned.defs ?? []) d.rel = R(d.rel);
  return { ...cleaned, src: R(cleaned.src) };
}

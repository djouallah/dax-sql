import * as P from '../../plan.js';
import { mapKids, mapScalars, conjuncts, free, subst } from '../decorrelate.js';
import { deepRefs, aggRefs, uniqueOnCols, isOneRow, canonExpanded, unwrapRefProject } from './helpers.js';

export function fuseSiblingJoins(root) {
  const walkScalar = (fn, x) => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: fn(x.rel) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [walkScalar(fn, c), walkScalar(fn, v)]), e: walkScalar(fn, x.e) };
    if (Array.isArray(x.a)) return { ...x, a: x.a.map(y => walkScalar(fn, y)) };
    return x;
  };

  // Unwrap a stack of 0+ windows (+ ref-only projects) over a base relation.
  const unwrapWindowStack = rel => {
    const wins = [];
    const colMap = new Map(rel.cols.map(c => [c, c]));
    let cur = rel;
    for (;;) {
      if (cur.k === 'project' && cur.items.every(i => i.expr.k === 'ref')) {
        const m = new Map(cur.items.map(i => [i.col, i.expr.col]));
        for (const [k, v] of colMap) if (m.has(v)) colMap.set(k, m.get(v));
        cur = cur.src;
        continue;
      }
      if (cur.k === 'window') {
        wins.push(cur);
        cur = cur.src;
        continue;
      }
      break;
    }
    wins.reverse();
    return { base: cur, wins, colMap };
  };

  // Extract normalized join-key signature between `L` (left cols) and `R` (right cols) for a LEFT JOIN.
  const parseLeftJoinOn = (on, lSet, rSet) => {
    if (!on) return null;
    const pairs = [];
    for (const c of conjuncts(on)) {
      if (c.k !== 'pop' || (c.op !== 'eq' && c.op !== 'key') || c.a[0]?.k !== 'ref' || c.a[1]?.k !== 'ref') return null;
      const [a, b] = c.a;
      if (lSet.has(a.col) && rSet.has(b.col)) pairs.push({ op: c.op, lCol: a.col, rCol: b.col });
      else if (rSet.has(a.col) && lSet.has(b.col)) pairs.push({ op: c.op, lCol: b.col, rCol: a.col });
      else return null;
    }
    return pairs.length ? pairs : null;
  };

  // Step 2: Fuse sibling CROSS JOINs and sibling window/lookup LEFT JOINs in a join chain.
  const fuseChain = (r, canonMemo) => {
    if (r.k !== 'join' || (r.kind !== 'left' && r.kind !== 'cross')) return null;
    // Peel a chain of `left` / `cross` joins (allowing ref-only projects between joins).
    const steps = [];
    let cur = r;
    const outCols = r.cols;
    const refRewrite = new Map();
    const resolveRef = c => {
      let x = c;
      while (refRewrite.has(x)) x = refRewrite.get(x);
      return x;
    };
    while (cur.k === 'join' && (cur.kind === 'left' || cur.kind === 'cross')) {
      steps.push({ kind: cur.kind, right: cur.right, on: cur.on });
      let next = cur.left;
      while (next.k === 'project' && next.items.every(i => i.expr.k === 'ref')) {
        for (const it of next.items) if (it.col !== it.expr.col) refRewrite.set(it.col, it.expr.col);
        next = next.src;
      }
      cur = next;
    }
    if (steps.length < 2) return null;
    const nCross = steps.filter(s => s.kind === 'cross').length;
    const nLeft = steps.length - nCross;
    if (nCross < 2 && nLeft < 2) return null;
    steps.reverse();
    const base = cur;
    const substMap = new Map(refRewrite);
    const fixExpr = x => (x ? subst(x, substMap) : x);

    let changed = false;
    const kept = []; // { kind, right, on, crossAgg?, winInfo?, leftPairs? }
    let availCols = new Set(base.cols);

    for (const raw of steps) {
      const step = { kind: raw.kind, right: raw.right, on: fixExpr(raw.on) };

      if (step.kind === 'cross' && isOneRow(step.right)) {
        const cRight = canonExpanded(step.right, canonMemo);
        // 2a. Identical 1-row CROSS JOIN deduplication (only when every exposed column maps into `dup`).
        const dup = kept.find(k => k.kind === 'cross' && k.cRight?.key === cRight.key);
        if (dup) {
          const dupMap = [];
          let allMapped = true;
          for (const rc of step.right.cols) {
            const idx = cRight.idxOf.get(rc);
            const match = idx == null ? null : [...dup.cRight.idxOf.entries()].find(([, j]) => j === idx)?.[0];
            if (!match) { allMapped = false; break; }
            dupMap.push([rc, match]);
          }
          if (allMapped) {
            for (const [rc, match] of dupMap) substMap.set(rc, match);
            changed = true;
            continue;
          }
        }
        // 2b. Merge sibling 0-key CROSS JOIN aggregates over the exact same canonical source.
        const { rel: aggRight, colMap: aggRightMap } = unwrapRefProject(step.right);
        if (aggRight.k === 'aggregate' && !aggRight.keys.length && !aggRight.sets && !free(aggRight).size) {
          const cSrc = canonExpanded(aggRight.src, canonMemo);
          const sib = kept.find(k => k.kind === 'cross' && k.aggNode && k.cAggSrc?.key === cSrc.key);
          if (sib) {
            const srcMap = new Map();
            for (const sc of aggRight.src.cols) {
              const idx = cSrc.idxOf.get(sc);
              const match = idx == null ? null : [...sib.cAggSrc.idxOf.entries()].find(([, j]) => j === idx)?.[0];
              if (match) srcMap.set(sc, match);
            }
            const srcSet = new Set(aggRight.src.cols);
            const allRefsMapped = aggRight.aggs.every(a => [...aggRefs(a)].every(c => !srcSet.has(c) || srcMap.has(c)));
            if (allRefsMapped) {
              const mergedAggs = [...sib.aggNode.aggs];
              for (const a of aggRight.aggs) {
                const newArg = a.arg ? subst(a.arg, srcMap) : null;
                const newExtra = a.extra ? {
                  ...a.extra,
                  ...(a.extra.delim ? { delim: subst(a.extra.delim, srcMap) } : {}),
                  ...(a.extra.k ? { k: subst(a.extra.k, srcMap) } : {}),
                  ...(a.extra.order ? { order: a.extra.order.map(o => ({ ...o, expr: subst(o.expr, srcMap) })) } : {}),
                } : {};
                mergedAggs.push({ col: a.col, fn: a.fn, arg: newArg, extra: newExtra });
              }
              sib.aggNode = { ...sib.aggNode, aggs: mergedAggs, cols: mergedAggs.map(a => a.col) };
              // Expose both `sib`'s original output cols and `step.right`'s output cols through a ref project.
              const sibProjItems = [
                ...sib.right.cols.map(c => ({ col: c, expr: P.ref(sib.aggOutMap.get(c) ?? c) })),
                ...step.right.cols.map(c => ({ col: c, expr: P.ref(aggRightMap.get(c)) })),
              ];
              for (const c of step.right.cols) { sib.aggOutMap.set(c, aggRightMap.get(c)); availCols.add(c); }
              sib.right = P.projectAs(sib.aggNode, sibProjItems);
              sib.cRight = canonExpanded(sib.right, canonMemo);
              changed = true;
              continue;
            }
          }
          kept.push({ ...step, cRight, aggNode: aggRight, aggOutMap: new Map(aggRightMap), cAggSrc: cSrc });
          for (const c of step.right.cols) availCols.add(c);
          continue;
        }
        kept.push({ ...step, cRight });
        for (const c of step.right.cols) availCols.add(c);
        continue;
      }

      if (step.kind === 'left' && step.on && !free(step.right).size) {
        const rSet = new Set(step.right.cols);
        const pairs = parseLeftJoinOn(step.on, availCols, rSet);
        if (pairs) {
          const info = unwrapWindowStack(step.right);
          const bKeyCols = pairs.map(p => info.colMap.get(p.rCol));
          if (bKeyCols.every(Boolean) && uniqueOnCols(info.base, bKeyCols)) {
            const cBase = canonExpanded(info.base, canonMemo);
            const sig = pairs.map((p, i) => `${p.op}:${resolveRef(p.lCol).id}=${cBase.idxOf.get(bKeyCols[i])}`).sort().join('|');
            const sib = kept.find(k => k.kind === 'left' && k.cBase?.key === cBase.key && k.sig === sig);
            if (sib) {
              // Remap `step.right`'s base columns to `sib`'s base columns and stack `step.right`'s windows on `sib.right`.
              const bMap = new Map();
              for (const bc of info.base.cols) {
                const idx = cBase.idxOf.get(bc);
                const match = [...sib.cBase.idxOf.entries()].find(([, j]) => j === idx)?.[0];
                if (match) bMap.set(bc, match);
              }
              // Map every exposed base col of `sib.right` back to `sib.info.base` cols.
              const sibColByBase = new Map();
              for (const [sc, bc] of sib.info.colMap) sibColByBase.set(bc, sc);
              // Map `info.base` cols to the actual exposed columns of `sib.right` (which window expressions read).
              const winMap = new Map();
              for (const [bc, sibBc] of bMap) {
                const exposed = sibColByBase.get(sibBc);
                if (exposed) winMap.set(bc, exposed);
              }
              let merged = sib.right;
              let canStack = true;
              for (const w of info.wins) {
                const needRefs = new Set([
                  ...w.part.flatMap(p => [...deepRefs(p)]),
                  ...w.fns.flatMap(f => [...(f.a ?? []).flatMap(x => [...deepRefs(x)]), ...f.order.flatMap(o => [...deepRefs(o.expr)])]),
                ]);
                if (![...needRefs].every(c => winMap.has(c))) { canStack = false; break; }
                const newPart = w.part.map(p => subst(p, winMap));
                const newFns = w.fns.map(f => ({
                  ...f,
                  ...(f.a ? { a: f.a.map(x => subst(x, winMap)) } : {}),
                  order: f.order.map(o => ({ ...o, expr: subst(o.expr, winMap) })),
                }));
                merged = { k: 'window', src: merged, part: newPart, fns: newFns, cols: [...merged.cols, ...newFns.map(f => f.col)] };
                for (const f of newFns) { winMap.set(f.col, f.col); availCols.add(f.col); }
              }
              if (canStack) {
                const mergedSet = new Set(merged.cols);
                let allMapped = true;
                const stepMap = new Map();
                for (const c of step.right.cols) {
                  const origInner = info.colMap.get(c);
                  const target = winMap.get(origInner);
                  if (target && mergedSet.has(target)) stepMap.set(c, target);
                  else { allMapped = false; break; }
                }
                if (allMapped) {
                  sib.right = merged;
                  for (const [k, v] of stepMap) substMap.set(k, v);
                  changed = true;
                  continue;
                }
              }
            }
            kept.push({ ...step, info, cBase, sig });
            for (const c of step.right.cols) availCols.add(c);
            continue;
          }
        }
      }

      kept.push(step);
      for (const c of step.right.cols) availCols.add(c);
    }

    if (!changed) return null;
    let built = base;
    for (const s of kept) {
      built = s.kind === 'cross' ? P.join('cross', built, s.right, null) : P.join(s.kind, built, s.right, fixExpr(s.on));
    }
    const items = outCols.map(c => {
      let target = c;
      while (substMap.has(target) && substMap.get(target) !== target) target = substMap.get(target);
      return { col: c, expr: P.ref(target) };
    });
    return P.projectAs(built, items);
  };

  const canonMemo = new WeakMap();
  // Walk join chains TOP-DOWN so an N-join chain is fused once in O(N) rather than O(N^2).
  const R2 = r => {
    if (r.k === 'join' && (r.kind === 'left' || r.kind === 'cross')) {
      // Recurse into non-chain subtrees first (base + every arm's right + scalars), then fuse once.
      const fused = fuseChain(r, canonMemo);
      if (fused) {
        // Recurse into the fused chain's leaves (base + right arms) and scalars, skipping chain spine.
        return mapScalars(mapKids(fused, k => (k.k === 'join' && (k.kind === 'left' || k.kind === 'cross') ? recurseArms(k) : R2(k))), x => walkScalar(R2, x));
      }
      return recurseArms(r);
    }
    r = mapKids(r, R2);
    r = mapScalars(r, x => walkScalar(R2, x));
    return r;
  };
  const recurseArms = r => {
    if (r.k === 'join' && (r.kind === 'left' || r.kind === 'cross')) {
      const left = recurseArms(r.left);
      const right = R2(r.right);
      const on = r.on ? walkScalar(R2, r.on) : r.on;
      return left === r.left && right === r.right && on === r.on ? r : { ...r, left, right, on };
    }
    if (r.k === 'project' && r.items.every(i => i.expr.k === 'ref') && r.src.k === 'join' && (r.src.kind === 'left' || r.src.kind === 'cross')) {
      const src = recurseArms(r.src);
      return src === r.src ? r : { ...r, src };
    }
    return R2(r);
  };
  for (const d of root.defs ?? []) d.rel = R2(d.rel);
  return { ...root, src: R2(root.src) };
}

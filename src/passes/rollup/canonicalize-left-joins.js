import { mapKids, mapScalars, refsOf } from '../decorrelate.js';
import { hasExists, extractJoinChain, buildJoinChain } from './helpers.js';

// Canonicalize independent scan-right LEFT JOIN order under aggregate/project nodes so identical
// star-schema join chains (e.g. Sales ⟕ Date ⟕ Product vs Sales ⟕ Product ⟕ Date) produce the
// exact same plan tree for `share` deduplication and deterministic floating-point aggregation order.
export function canonicalizeLeftJoins(root) {
  const stepKey = s => {
    const tbl = s.right.table?.name ?? '';
    const cols = [...refsOf(s.on)].map(c => (c.lineage ? `${c.lineage.table?.name ?? ''}.${c.lineage.name}` : c.name)).sort().join(',');
    return `${tbl}\0${cols}`;
  };
  const canonChain = src => {
    const { base, steps } = extractJoinChain(src);
    if (steps.length < 2) return src;
    let changed = false;
    const out = steps.slice();
    let i = 0;
    while (i < out.length) {
      if (out[i].kind !== 'left' || out[i].right.k !== 'scan' || !out[i].on || hasExists(out[i].on)) { i++; continue; }
      let j = i + 1;
      while (j < out.length && out[j].kind === 'left' && out[j].right.k === 'scan' && out[j].on && !hasExists(out[j].on)) j++;
      if (j - i >= 2) {
        const seg = out.slice(i, j), m = seg.length;
        const colOwner = new Map();
        for (let a = 0; a < m; a++) for (const c of seg[a].right.cols) colOwner.set(c, a);
        const deps = Array.from({ length: m }, () => new Set());
        const rev = Array.from({ length: m }, () => []);
        for (let b = 0; b < m; b++) {
          for (const c of refsOf(seg[b].on)) {
            const owner = colOwner.get(c);
            if (owner != null && owner !== b && !deps[b].has(owner)) {
              deps[b].add(owner);
              rev[owner].push(b);
            }
          }
        }
        const keys = seg.map(stepKey);
        const indeg = deps.map(d => d.size);
        const ready = [];
        for (let a = 0; a < m; a++) if (indeg[a] === 0) ready.push(a);
        const order = [];
        while (ready.length) {
          ready.sort((a, b) => (keys[a] < keys[b] ? -1 : keys[a] > keys[b] ? 1 : a - b));
          const u = ready.shift();
          order.push(u);
          for (const v of rev[u]) if (--indeg[v] === 0) ready.push(v);
        }
        if (order.length === m && order.some((idx, pos) => idx !== pos)) {
          for (let k = 0; k < m; k++) out[i + k] = seg[order[k]];
          changed = true;
        }
      }
      i = j;
    }
    return changed ? buildJoinChain(base, out, -1) : src;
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
    r = mapScalars(r, walkScalar);
    if (r.k === 'aggregate' || r.k === 'project') {
      const next = canonChain(r.src);
      if (next !== r.src) return { ...r, src: next };
    }
    return r;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// Fusion: measures over the same rows, grouped by the same keys and joined to the same rows,
// are one grouping that computes them all. Decorrelation leaves each measure of a
// SUMMARIZECOLUMNS (and of a row of an iterator) its own grouping, left-joined to the groups:
//
//   π(⟕_{outer ≡ key}(L, γ_key aggs₁(R)))   and, around it,   π(⟕_{outer ≡ key}(…, γ_key aggs₂(R')))
//
// where R and R' are the same relation (the same operators over the same tables, up to their
// columns' ids): one γ_key aggs₁ aggs₂(R) instead, read by both.
import * as P from '../plan.js';
import { kids, scalarsOf, mapKids } from './decorrelate.js';

export function fuse(root) {
  for (const d of root.defs ?? []) d.rel = F(d.rel);
  return { ...root, src: F(root.src) };
}

function F(r) {
  r = mapKids(r, F);
  const m = measureJoin(r);
  if (!m) return r;
  const into = mergeInto(m.left, m);
  if (!into) return r;
  // One projection over the join (the next measure finds the join under it): r's items read
  // through into's.
  const by = new Map(into.items.map(i => [i.col, i.expr]));
  return P.projectAs(into.src, r.items.map(i => ({ col: i.col, expr: remap(i.expr, by, true) })));
}

// π(⟕(left, γ, on)) with on the AND of each outer expression ≡ (or =) the γ's key: { left, g, outer, ops }.
function measureJoin(r) {
  if (r.k !== 'project' || r.src.k !== 'join' || r.src.kind !== 'left') return null;
  const g = r.src.right;
  if (g.k !== 'aggregate' || !g.keys.length || g.sets) return null;
  const on = conjuncts(r.src.on);
  if (on.length !== g.keys.length) return null;
  const outer = [], ops = [];
  for (let i = 0; i < on.length; i++) {
    const c = on[i];
    if (c.k !== 'pop' || (c.op !== 'key' && c.op !== 'eq') || c.a[1].k !== 'ref' || c.a[1].col !== g.keys[i].col) return null;
    outer.push(c.a[0]);
    ops.push(c.op);
  }
  return { proj: r, left: r.src.left, on: r.src.on, g, outer, ops };
}
const conjuncts = x => (x.k === 'pop' && x.op === 'and' ? x.a.flatMap(conjuncts) : x.k === 'op' && x.op === 'and' ? x.a.flatMap(conjuncts) : [x]);

// The left chain of measure joins below, with m's aggregates in the first grouping like m's:
// each π on the way passing m's aggregates through. Null when there is none.
function mergeInto(L, m) {
  const n = measureJoin(L);
  if (!n) return null;
  const map = sameGroup(n, m);
  if (map) {
    const aggs = m.g.aggs.map(a => ({ ...a, arg: a.arg && remap(a.arg, map), extra: remapExtra(a.extra, map) }));
    const g = { ...n.g, aggs: [...n.g.aggs, ...aggs], cols: [...n.g.cols, ...aggs.map(a => a.col)] };
    return P.projectAs(P.join('left', n.left, g, n.on), [...n.proj.items, ...pass(m.g.aggs)]);
  }
  const deeper = mergeInto(n.left, m);
  return deeper ? P.projectAs(P.join('left', deeper, n.g, n.on), [...n.proj.items, ...pass(m.g.aggs)]) : null;
}
const pass = aggs => aggs.map(a => ({ col: a.col, expr: P.ref(a.col) }));

// Whether n's grouping is m's: the same outer values, the same keys over the same relation.
// -> the map from m's columns to n's, or null.
function sameGroup(n, m) {
  if (n.outer.length !== m.outer.length || n.ops.some((o, i) => o !== m.ops[i])) return null;
  if (!n.outer.every((x, i) => same(x, m.outer[i]))) return null;
  const a = canon(n.g.src), b = canon(m.g.src);
  if (a.key !== b.key) return null;
  const map = new Map(b.cols.map((c, i) => [c, a.cols[i]]));
  const keyOf = (g, cv) => g.keys.map(k => text(k.expr, cv)).join('|');
  return keyOf(n.g, a.ids) === keyOf(m.g, b.ids) ? map : null;
}
const same = (x, y) => text(x, new Map()) === text(y, new Map());

// --- a relation up to its columns' ids ---------------------------------------------------

// { key, cols, ids }: the relation as text, its columns numbered in the order they are made
// (a column made outside it named by its own id), and those columns in that order.
// deep: a column of the relation read inside an EXISTS in it is named by its number too (two
// copies of a filter whose EXISTS reads the row it tests are the same).
export function canon(rel, deep = false, around = null) {
  const ids = new Map(around ?? []), cols = [];
  ids.deep = deep;
  let local = 0;
  const number = r => {
    for (const k of kids(r)) number(k);
    for (const c of r.cols) if (!ids.has(c)) { ids.set(c, around ? `e${local++}` : local++); cols.push(c); }
  };
  number(rel);
  const parts = [];
  const walk = r => {
    for (const k of kids(r)) walk(k);
    parts.push(`${r.k}:${nodeText(r, ids)}`);
  };
  walk(rel);
  return { key: parts.join(';'), cols, ids };
}

const relKeys = new WeakMap();
function hash64(s) {
  let h1 = 0x811c9dc5, h2 = 5381;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = (Math.imul(h2, 33) ^ c) >>> 0;
  }
  return `${h1.toString(36)}_${h2.toString(36)}`;
}
function nodeText(r, ids) {
  const S = x => text(x, ids);
  switch (r.k) {
    case 'scan': return `${r.table.name}|${r.cols.map(c => c.lineage?.source ?? c.name).join(',')}`;
    case 'shared': {
      if (!relKeys.has(r.def.rel)) relKeys.set(r.def.rel, hash64(canon(r.def.rel, true).key));
      return `v(${relKeys.get(r.def.rel)}|${r.picks.map(c => r.def.rel.cols.indexOf(c)).join(',')})`;
    }
    case 'join': return `${r.kind}|${r.on ? S(r.on) : ''}`;
    case 'apply': return `${r.outer}`;
    case 'union': return r.picks.map(p => p.map(c => ids.get(c)).join(',')).join('/');
    case 'aggregate': return `${r.keys.map(k => S(k.expr)).join(',')}|${r.sets ? JSON.stringify(r.sets) : ''}|${r.aggs.map(a => `${a.fn}(${a.arg ? S(a.arg) : ''})${JSON.stringify({ ...a.extra, delim: a.extra?.delim && S(a.extra.delim), k: a.extra?.k && S(a.extra.k), order: a.extra?.order?.map(o => `${S(o.expr)} ${o.desc}`) })}`).join(',')}`;
    case 'window': return `${r.part.map(S).join(',')}|${r.fns.map(f => `${f.fn}(${(f.a ?? []).map(S).join(',')}|${f.order.map(o => `${S(o.expr)} ${o.desc} ${o.mode} ${o.blanks} ${o.t}`).join(',')}|${f.frame ? `${f.frame.type}:${f.frame.start}:${f.frame.end}` : ''})`).join(',')}`;
    case 'values': return `${r.cols.map(c => c.t).join(',')}|${r.rows.map(row => row.map(S).join(',')).join('/')}`;
    case 'series': return `${S(r.start)},${S(r.end)},${S(r.step)},${r.t}`;
  }
  return scalarsOf(r).map(S).join(',');
}

export function text(x, ids) {
  if (!x || typeof x !== 'object') return String(x);
  const S = y => text(y, ids);
  switch (x.k) {
    case 'ref': return ids.has(x.col) ? `#${ids.get(x.col)}` : `@${x.col.id}`;
    case 'lit': return `${x.t}:${typeof x.v === 'bigint' ? `${x.v}n` : JSON.stringify(x.v)}`;
    case 'param': return `param:${x.t}:${x.v}`;
    case 'op': return `${x.op}(${x.a.map(S).join(',')})`;
    case 'fn': return `${x.name}(${x.a.map(S).join(',')})`;
    case 'pop': return `${x.op}${x.name ?? ''}${x.to ?? ''}(${x.a.map(S).join(',')})`;
    case 'case': return `case(${x.w.map(([c, v]) => `${S(c)}:${S(v)}`).join(',')};${S(x.e)})`;
    case 'exists': { const c = ids.deep ? canon(x.rel, true, ids) : canon(x.rel); return `exists(${c.key})`; }
  }
  return `?${x.k}`;
}

// A scalar with m's columns as n's (`exprs`: map's values are expressions, not columns).
export function remap(x, map, exprs = false) {
  if (!x || typeof x !== 'object') return x;
  if (x.k === 'ref') return map.has(x.col) ? (exprs ? map.get(x.col) : P.ref(map.get(x.col))) : x;
  if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return { ...x, a: x.a.map(y => remap(y, map, exprs)) };
  if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [remap(c, map, exprs), remap(v, map, exprs)]), e: remap(x.e, map, exprs) };
  return x;
}
export const remapExtra = (e, map) => (e ? { ...e, ...(e.delim ? { delim: remap(e.delim, map) } : {}), ...(e.k ? { k: remap(e.k, map) } : {}), ...(e.order ? { order: e.order.map(o => ({ ...o, expr: remap(o.expr, map) })) } : {}) } : e);

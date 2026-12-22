// Fusion before the plan is unnested: the measures of a SUMMARIZECOLUMNS (and of a row of an iterator)
// are a chain of applies, each a grouping of no key (one row) over the rows its filter keeps:
//
//   (L ×ᴬ γ_a(σ_p R)) ×ᴬ γ_b(σ_{p ∧ q} R')
//
// where R and R' are the same relation (the same operators over the same tables, up to their
// columns' ids) and the second filter holds the first's terms: one grouping computes both,
// L ×ᴬ γ_{a, b'}(σ_p R), each of the second's aggregates over the rows q keeps (b' its argument
// under CASE WHEN q, COUNT(*) a count of CASE WHEN q THEN 1) — for the aggregates that pass over a
// NULL, so the rows q drops count for none. Each aggregate keeps its column: what reads it reads
// the same column.
import * as P from '../plan.js';
import { mapKids, conjuncts, free, refsOf, subst } from './decorrelate.js';
import { canon, text } from './fuse.js';

// A scalar reading R's columns for R''s (an EXISTS' relation too).
const remap = (x, map) => x && subst(x, map);
const remapExtra = (e, map) => (e ? { ...e, ...(e.delim ? { delim: remap(e.delim, map) } : {}), ...(e.k ? { k: remap(e.k, map) } : {}), ...(e.order ? { order: e.order.map(o => ({ ...o, expr: remap(o.expr, map) })) } : {}) } : e);

// Aggregates whose value over rows is their value over the rows whose argument is not NULL.
const SKIP_NULL = new Set(['sum', 'avg', 'min', 'max', 'count', 'count0', 'count_values', 'count_distinct', 'dcount0', 'dcountnb', 'string_agg', 'median', 'stdev_s', 'stdev_p', 'var_s', 'var_p', 'product']);
const canGuard = x => SKIP_NULL.has(x.fn) || x.fn === 'count_star' || x.fn === 'countrows';

function hasExists(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'exists') return true;
  if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return x.a.some(hasExists);
  if (x.k === 'case') return x.w.some(([c, v]) => hasExists(c) || hasExists(v)) || hasExists(x.e);
  return false;
}

function guardAgg(x, q, map) {
  const when = (v, t) => ({ k: 'case', w: [[q, v]], e: { k: 'lit', v: null, t }, t });
  const arg = x.arg && (map ? remap(x.arg, map) : x.arg);
  const extra = map ? remapExtra(x.extra, map) : x.extra;
  if (!q) return { ...x, arg, extra };
  if (x.fn === 'count_star') return { ...x, fn: 'count_values', arg: when({ k: 'lit', v: 1, t: 'int', nn: true }, 'int'), extra: { ...extra, t: 'int' } };
  if (x.fn === 'countrows') return { ...x, fn: 'count', arg: when({ k: 'lit', v: 1, t: 'int', nn: true }, 'int'), extra: { ...extra, t: 'int' } };
  return { ...x, arg: when(arg, arg.t), extra };
}

export function fuseApplies(root) {
  const F = r => {
    r = mapKids(r, F);
    if (r.k !== 'apply' || !oneRow(r.right)) return r;
    // The chain below r, nearest first: an earlier grouping r's may join.
    for (let a = r.left, path = []; a.k === 'apply' && oneRow(a.right); path.push(a), a = a.left) {
      const merged = merge(a.right, r.right);
      if (!merged) continue;
      // r's grouping reads none of the columns the applies between make (they are siblings).
      const fr = free(r.right);
      if (path.some(b => b.right.cols.some(c => fr.has(c)))) break;
      if (a.right.cols.some(c => fr.has(c))) continue;
      const into = { ...a, right: merged, cols: [...a.left.cols, ...merged.cols] };
      const rebuilt = path.reduceRight((below, b) => ({ ...b, left: below, cols: [...below.cols, ...b.right.cols] }), into);
      return rebuilt;
    }
    return r;
  };
  for (const d of root.defs ?? []) d.rel = F(d.rel);
  return { ...root, src: F(root.src) };
}

const oneRow = r => r.k === 'aggregate' && !r.keys.length;
// A grouping's rows and its filter's terms (none when it is over no filter).
const rowsOf = g => (g.src.k === 'select' ? { rel: g.src.src, terms: conjuncts(g.src.pred) } : { rel: g.src, terms: [] });

// g's grouping with h's aggregates joined to it, or null: the same rows, with any terms unique
// to g or h moved into CASE WHEN guards on their aggregates.
function merge(g, h) {
  const G = rowsOf(g), H = rowsOf(h);
  // deep: two copies whose EXISTS reads the row it tests are the same rows.
  const a = canon(G.rel, true), b = canon(H.rel, true);
  if (a.key !== b.key) return null;
  const map = new Map(b.cols.map((c, i) => [c, a.cols[i]]));
  const gEntries = G.terms.map(term => ({ term, key: text(term, a.ids) }));
  const common = [], onlyH = [];
  for (const c of H.terms) {
    const k = text(c, b.ids);
    const i = gEntries.findIndex(e => e.key === k);
    if (i >= 0) { common.push(gEntries[i].term); gEntries.splice(i, 1); }
    else onlyH.push(remap(c, map));
  }
  const onlyG = gEntries.map(e => e.term);
  const innerCols = new Set(G.rel.cols);
  const isInnerOnly = t => !hasExists(t) && [...refsOf(t)].every(c => innerCols.has(c));
  const isOuterOnly = t => {
    const rs = refsOf(t);
    return rs.size > 0 && [...rs].every(c => !innerCols.has(c));
  };
  // Moving correlated terms out of WHERE into CASE WHEN inside an aggregate both breaks
  // decorrelation (turning hash LEFT JOINs into nested-loop LATERAL scans, e.g. RANKX) and, for
  // outer-only predicates, fails DuckDB's binder ("LATERAL join cannot contain aggregates").
  // When both sides have unique predicates (onlyG non-empty), only move purely inner predicates.
  if (onlyG.length) {
    if (!onlyG.every(isInnerOnly) || !onlyH.every(isInnerOnly)) return null;
    if (!g.aggs.every(canGuard) || !h.aggs.every(canGuard)) return null;
  } else if (onlyH.length) {
    if (onlyH.some(t => hasExists(t) || isOuterOnly(t)) || !h.aggs.every(canGuard)) return null;
  }
  const qG = onlyG.length ? P.and(onlyG) : null;
  const qH = onlyH.length ? P.and(onlyH) : null;
  const src = common.length ? P.select(G.rel, P.and(common)) : G.rel;
  const gAggs = qG ? g.aggs.map(x => guardAgg(x, qG, null)) : g.aggs;
  const hAggs = h.aggs.map(x => guardAgg(x, qH, map));
  return { ...g, src, aggs: [...gAggs, ...hAggs], cols: [...gAggs.map(x => x.col), ...hAggs.map(x => x.col)] };
}


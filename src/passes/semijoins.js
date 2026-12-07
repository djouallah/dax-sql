// Correlated EXISTS that match a row by columns of its own, as joins (the correlated plan's: DuckDB
// unnests what is left):
//
//   σ_{EXISTS(σ x₁ ≡ a₁ ∧ … ∧ xₙ ≡ aₙ ∧ q (R))}(S)  →  S ⋈ δ(π_{a₁…aₙ} σ_q R) on x₁ ≡ a₁ ∧ … ∧ xₙ ≡ aₙ
//
// for n ≥ 2 (a row matched by its identity: the TREATAS of a table's columns), or n = 1 for a
// model table's rows matched on its key by a q that reads the rows around (below), x the rows'
// columns (S's), a of R's alone, q reading none of S's (a column of the rows around S, it may:
// the join is then over the values of those rows). The distinct rows of R's values keep each row
// of S once. Unnested by an engine, the EXISTS is a semi join of S's rows for each value
// of the rows around them, every one of S's rows crossed with those values first: on rows that a
// TREATAS of many columns matches (the SQL front end's AGG over a join), a product of millions.
import * as P from '../plan.js';
import { mapKids, mapScalars, conjuncts, refsOf, free } from './decorrelate.js';

export function semijoins(root) {
  const S = x => {
    if (!x || typeof x !== 'object') return x;
    if (x.k === 'exists') return { ...x, rel: R(x.rel) };
    if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return { ...x, a: x.a.map(S) };
    if (x.k === 'case') return { ...x, w: x.w.map(([c, v]) => [S(c), S(v)]), e: S(x.e) };
    return x;
  };
  const R = r => {
    r = mapScalars(mapKids(r, R), S);
    if (r.k !== 'select') return r;
    let src = r.src;
    const keep = [], all = conjuncts(r.pred);
    // Another condition that reads the rows around: S is crossed with their values anyway (semi).
    const mine = new Set(src.cols), reads = e => e.k !== 'exists' && [...refsOf(e)].some(col => !mine.has(col));
    const alone = !all.some(reads);
    for (const c of all) {
      const j = semi(src, c, alone);
      if (j) src = j; else keep.push(c);
    }
    if (src === r.src) return r;
    return keep.length ? P.select(src, P.and(keep)) : src;
  };
  for (const d of root.defs ?? []) d.rel = R(d.rel);
  return { ...root, src: R(root.src) };
}

// S ⋈ δ(π_a σ_q R) for the condition c of S's rows, or null when c is not of that kind.
function semi(src, c, alone) {
  if (c.k !== 'exists' || c.rel.k !== 'select') return null;
  const mine = new Set(src.cols), R = c.rel.src, theirs = new Set(R.cols);
  if ([...free(R)].some(col => mine.has(col))) return null;
  const ofR = x => refsOf(x).size > 0 && [...refsOf(x)].every(col => theirs.has(col)) && !hasExists(x);
  const keys = [], rest = [];
  for (const e of conjuncts(c.rel.pred)) {
    const m = e.k === 'op' && e.op === 'eqs' ? P.key : e.k === 'pop' && (e.op === 'eq' || e.op === 'key') ? (e.op === 'eq' ? P.eq : P.key) : null;
    const [l, r] = m ? e.a : [];
    const pair = !m ? null : l.k === 'ref' && mine.has(l.col) && ofR(r) ? [l, r] : r.k === 'ref' && mine.has(r.col) && ofR(l) ? [r, l] : null;
    if (pair) keys.push({ x: pair[0], a: pair[1], m });
    else rest.push(e);
  }
  // One column DuckDB matches as it is (a mark join on it), unless the EXISTS reads the rows
  // around S too: it then crosses S's rows with their values first. For a model table's rows
  // matched on its key, and nothing else of S reading those rows, that is the table by the groups
  // (a dimension's rows in a SUMMARIZE cluster: DISTINCTCOUNT of customer_demographics for each
  // brand and state, 1.9 million rows by 36 thousand groups at SF1; tpcds
  // blind20261206x47653105119-0040, over 300 s). Not a date table: a calendar's thousands of rows
  // crossed are few, and DuckDB plans the join worse (fuzz3-0112, PARALLELPERIOD's dates by city
  // and color: 19 s, over 120 s as a join). Not where another condition on S reads the rows
  // around (store by city there): DuckDB pairs them already. Not rows that are no table's (the
  // INTERSECT of two facts' keys by year, adv-r2-basket-items-in-both-channels: 0.6 s, over 120 s
  // as a join). Several columns (a row's identity: TREATAS of a table's columns), it
  // crosses them with those values anyway.
  let inner = rest.length ? P.select(R, P.and(rest)) : R;
  const around = [...free(inner)];
  if (around.some(col => mine.has(col))) return null;
  if (!keys.length || keys.length < 2 && !(around.length && alone && src.k === 'scan' && keys[0].x.col.lineage === src.table.key && src.table.dataCategory !== 'Time')) return null;
  // R's rows matched to a value of the rows around by their own column (a SUMMARIZE row's sales,
  // of its year: Year ≡ y, in R's σ or the EXISTS' own): the match a condition of the join, R's
  // column among the values, when nothing else of R reads the rows around. The values are then
  // R's alone, made once, not for each row around (under an iterator that reads the rows around,
  // as SUMX(VALUES(Product)) of LASTNONBLANK under SUMMARIZE('Sales', Year): those values rebuilt
  // for each year, product and date, a hundred million rows over patterns' 3,769 sales;
  // context-summarize-year-lastnonblank-inventory 1.5 s, 48 ms so). Exact: of the values, those
  // matching the one value around are R's rows that match it.
  if (around.length) {
    const out = new Set(around), lifted = [];
    const R2 = peel(R, out, lifted);
    const left = [];
    for (const e of rest) {
      const p = liftable(e, out, x => ofR(x) || refsOf(x).size > 0 && [...refsOf(x)].every(col => R2.cols.includes(col)) && !hasExists(x));
      if (p) lifted.push(p); else left.push(e);
    }
    const closed = left.length ? P.select(R2, P.and(left)) : R2;
    if (lifted.length && !free(closed).size) { inner = closed; keys.push(...lifted); }
  }
  const vals = P.distinct(P.project(inner, keys.map((k, i) => ({ name: `${k.x.col.name}_${i}`, expr: k.a, t: k.x.col.t }))));
  const j = P.join('inner', src, vals, P.and(keys.map((k, i) => k.m(P.ref(k.x.col), P.ref(vals.cols[i])))));
  return P.projectAs(j, src.cols.map(col => ({ col, expr: P.ref(col) })));
}

// x ≡ a, x a column of the rows around (out), a of the relation's own (own): { x, a, m }, or null.
function liftable(e, out, own) {
  const m = e.k === 'op' && e.op === 'eqs' ? P.key : e.k === 'pop' && (e.op === 'eq' || e.op === 'key') ? (e.op === 'eq' ? P.eq : P.key) : null;
  if (!m) return null;
  const [l, r] = e.a;
  const pair = l.k === 'ref' && out.has(l.col) && own(r) ? [l, r] : r.k === 'ref' && out.has(r.col) && own(l) ? [r, l] : null;
  return pair && { x: pair[0], a: pair[1], m };
}

// R with its σ's matches to the rows around (out) taken out, each's value of R's own a column of
// R (under its π and δ): those matches pushed to `lifted` as { x, a: R's column, m }. R itself
// when there are none.
function peel(R, out, lifted) {
  if (R.k === 'distinct') { const s = peel(R.src, out, lifted); return s === R.src ? R : P.distinct(s); }
  if (R.k === 'project') {
    const n = lifted.length, s = peel(R.src, out, lifted);
    if (s === R.src) return R;
    const items = [...R.items];
    for (const p of lifted.slice(n)) {
      const col = P.newCol(`${p.x.col.name}_m`, p.x.col.t);
      items.push({ col, expr: p.a });
      p.a = P.ref(col);
    }
    return P.projectAs(s, items);
  }
  if (R.k === 'select') {
    const own = new Set(R.src.cols), keep = [], found = [];
    for (const e of conjuncts(R.pred)) {
      const p = liftable(e, out, x => refsOf(x).size > 0 && [...refsOf(x)].every(col => own.has(col)) && !hasExists(x));
      if (p) found.push(p); else keep.push(e);
    }
    if (!found.length) return R;
    lifted.push(...found);
    return keep.length ? P.select(R.src, P.and(keep)) : R.src;
  }
  return R;
}

function hasExists(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'exists') return true;
  if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return x.a.some(hasExists);
  if (x.k === 'case') return x.w.some(([c, v]) => hasExists(c) || hasExists(v)) || hasExists(x.e);
  return false;
}

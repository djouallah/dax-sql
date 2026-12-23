// Opt-in 2-stage key probe pass (#43): discovers closed, selective single-key dimension
// semi-joins (EXISTS predicates and selective INNER JOINs) and rewrites them using host-supplied
// probe results (exact key lists or numeric/date min-max ranges). Pure relational algebra: every
// rewrite uses plain plan operators (in, eq, isnull, cmp, false) and round-trips through Substrait.
import * as P from '../plan.js';
import { kids, mapKids, scalarsOf, conjuncts, refsOf, free } from './decorrelate.js';
import { prune } from './prune.js';

const SUPPORTED_TYPES = new Set(['int', 'double', 'decimal', 'string', 'datetime', 'date', 'bool']);
// Range pruning (x >= min AND x <= max) is sound only on binary-ordered numeric/date types,
// never on strings (DAX uses ICU collation, SQL BETWEEN uses binary order) or booleans.
const RANGE_TYPES = new Set(['int', 'double', 'decimal', 'datetime', 'date']);

// 64-bit FNV-1a hash in pure JS (QuickJS/browser safe, deterministic across runtimes).
function hash64(text) {
  let h = 0xcbf29ce484222325n;
  for (let i = 0; i < text.length; i++) {
    h ^= BigInt(text.charCodeAt(i));
    h = (h * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return h.toString(16).padStart(16, '0');
}

function normalizeValue(v, t) {
  if (v === null || v === undefined) return null;
  if (t === 'int') {
    if (typeof v === 'bigint') return v;
    const n = Number(v);
    return Number.isInteger(n) && Number.isSafeInteger(n) ? n : null;
  }
  if (t === 'double' || t === 'decimal') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  if (t === 'bool') return Boolean(v);
  if (t === 'string') return String(v);
  if (t === 'datetime' || t === 'date') {
    let s;
    if (v instanceof Date) {
      if (Number.isNaN(v.getTime())) return null;
      s = v.toISOString();
    } else {
      s = String(v).trim();
    }
    // Normalize ISO-8601 timestamps like '2024-01-15T00:00:00.000Z' -> '2024-01-15' (or 'YYYY-MM-DD HH:MM:SS').
    // Any other text (an offset from UTC, a time not read whole) is no value: the query is left as it is.
    const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(:\d{2}(?:\.\d+)?)?(?:Z|\+00(?::?00)?)?)?$/.exec(s);
    if (!m) return null;
    const time = m[2] && `${m[2]}${m[3] ?? ':00'}`;
    if (t === 'date' || !time || /^00:00:00(?:\.0+)?$/.test(time)) return m[1];
    return `${m[1]} ${time}`;
  }
  return null;
}

function makeLit(v, t) {
  const norm = normalizeValue(v, t);
  if (norm === null) return null;
  return { k: 'lit', v: norm, t, nn: true };
}

function cmpVal(a, b, t) {
  if (t === 'datetime' || t === 'date') return a < b ? -1 : a > b ? 1 : 0;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Build a plan predicate on `x` from a host-supplied probe answer.
// Returns { exact, pred } where exact=true means `pred` completely replaces the semi-join,
// and exact=false means `pred` is a sound over-approximation (range) to AND alongside it.
function buildPred(x, isKeyOp, answer, maxKeys) {
  const t = x.t;
  if (!SUPPORTED_TYPES.has(t) || answer == null || answer.skip) return { exact: false, pred: null };

  if (Array.isArray(answer)) {
    let hasNull = false;
    const seen = new Set(), lits = [];
    for (const raw of answer) {
      if (raw === null || raw === undefined) { hasNull = true; continue; }
      const lit = makeLit(raw, t);
      if (!lit) return { exact: false, pred: null };
      const k = `${typeof lit.v}:${String(lit.v)}`;
      if (!seen.has(k)) { seen.add(k); lits.push(lit); }
    }
    const nullMatch = isKeyOp && hasNull;
    if (!lits.length) return { exact: true, pred: nullMatch ? P.isNull(x) : P.FALSE };
    if (lits.length <= maxKeys) {
      const match = lits.length === 1 ? P.eq(x, lits[0]) : { k: 'pop', op: 'in', a: [x, ...lits], t: 'bool', nn: true };
      return { exact: true, pred: nullMatch ? P.or([P.isNull(x), match]) : match };
    }
    if (!RANGE_TYPES.has(t)) return { exact: false, pred: null };
    let lo = lits[0], hi = lits[0];
    for (let i = 1; i < lits.length; i++) {
      if (cmpVal(lits[i].v, lo.v, t) < 0) lo = lits[i];
      if (cmpVal(lits[i].v, hi.v, t) > 0) hi = lits[i];
    }
    const range = P.and([P.cmp('ge', x, lo), P.cmp('le', x, hi)]);
    return { exact: false, pred: nullMatch ? P.or([P.isNull(x), range]) : range };
  }

  if (typeof answer === 'object' && Object.hasOwn(answer, 'min') && Object.hasOwn(answer, 'max')) {
    // MIN and MAX leave blanks out: unless the answer says there is none, a key may match one.
    const nullMatch = isKeyOp && answer.hasNull !== false && answer.count !== 0;
    if (answer.min == null && answer.max == null) {
      return nullMatch ? { exact: answer.hasNull === true, pred: P.isNull(x) } : { exact: true, pred: P.FALSE };
    }
    if (!RANGE_TYPES.has(t)) return { exact: false, pred: null };
    const lo = makeLit(answer.min, t), hi = makeLit(answer.max, t);
    if (!lo || !hi) return { exact: false, pred: null };
    const range = P.and([P.cmp('ge', x, lo), P.cmp('le', x, hi)]);
    return { exact: false, pred: nullMatch ? P.or([P.isNull(x), range]) : range };
  }

  return { exact: false, pred: null };
}

function hasExists(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'exists') return true;
  if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return x.a.some(hasExists);
  if (x.k === 'case') return x.w.some(([c, v]) => hasExists(c) || hasExists(v)) || hasExists(x.e);
  return false;
}

function hasParamScalar(x) {
  if (!x || typeof x !== 'object') return false;
  if (x.k === 'param') return true;
  if (x.k === 'exists') return hasParamRel(x.rel);
  if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') return x.a.some(hasParamScalar);
  if (x.k === 'case') return x.w.some(([c, v]) => hasParamScalar(c) || hasParamScalar(v)) || hasParamScalar(x.e);
  return false;
}

function hasParamRel(r, seen = new Set()) {
  if (!r || typeof r !== 'object' || seen.has(r)) return false;
  seen.add(r);
  if (scalarsOf(r).some(hasParamScalar)) return true;
  if (r.k === 'shared' && hasParamRel(r.def.rel, seen)) return true;
  return kids(r).some(k => hasParamRel(k, seen));
}

function hasScan(r, seen = new Set()) {
  if (!r || typeof r !== 'object' || seen.has(r)) return false;
  seen.add(r);
  if (r.k === 'scan') return true;
  if (r.k === 'shared') return hasScan(r.def.rel, seen);
  return kids(r).some(k => hasScan(k, seen));
}

// A subquery is worth probing only when it narrows rows (has a select/join/apply/values/union),
// not when it is a bare unfiltered scan of an entire table.
function isSelective(r, seen = new Set()) {
  if (!r || typeof r !== 'object' || seen.has(r)) return false;
  seen.add(r);
  if (r.k === 'select' || r.k === 'join' || r.k === 'apply' || r.k === 'values' || r.k === 'union') return true;
  if (r.k === 'shared') return isSelective(r.def.rel, seen);
  return kids(r).some(k => isSelective(k, seen));
}

function isProbeable(r) {
  return !free(r).size && hasScan(r) && isSelective(r) && !hasParamRel(r);
}

// Whether relation r has at most one row per distinct value of column `col`.
function uniqueOn(r, col) {
  if (!r || !col) return false;
  switch (r.k) {
    case 'distinct': return r.cols.length === 1 && r.cols[0] === col;
    case 'aggregate': return r.keys.length === 1 && r.keys[0].col === col;
    case 'scan': return col.lineage != null && col.lineage === r.table.key;
    case 'select': return uniqueOn(r.src, col);
    case 'project': return r.items.length === 1 && r.items[0].col === col && r.items[0].expr.k === 'ref' && uniqueOn(r.src, r.items[0].expr.col);
    case 'shared': return r.picks.length === 1 && r.cols[0] === col && uniqueOn(r.def.rel, r.picks[0]);
    default: return false;
  }
}

// Count every reference to every column across a relation/scalar tree, including implicit
// references from distinct, union.picks, shared.picks, and output items/order.
function countRefs(root) {
  const counts = new Map();
  const inc = c => { if (c) counts.set(c, (counts.get(c) ?? 0) + 1); };
  const S = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'ref') { inc(x.col); return; }
    if (x.k === 'exists') { R(x.rel); return; }
    if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') x.a.forEach(S);
    else if (x.k === 'case') { x.w.forEach(([c, v]) => { S(c); S(v); }); S(x.e); }
  };
  const R = r => {
    if (!r || typeof r !== 'object') return;
    scalarsOf(r).forEach(S);
    if (r.k === 'distinct') r.cols.forEach(inc);
    else if (r.k === 'union') r.picks.forEach(ps => ps.forEach(inc));
    else if (r.k === 'shared') r.picks.forEach(inc);
    kids(r).forEach(R);
  };
  for (const d of root.defs ?? []) R(d.rel);
  R(root.src);
  for (const i of root.items ?? []) S(i.expr);
  for (const o of root.order ?? []) S(o.expr);
  return counts;
}

function countLocalRefs(rel, extraScalar = null) {
  const counts = new Map();
  const inc = c => { if (c) counts.set(c, (counts.get(c) ?? 0) + 1); };
  const S = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'ref') { inc(x.col); return; }
    if (x.k === 'exists') { R(x.rel); return; }
    if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') x.a.forEach(S);
    else if (x.k === 'case') { x.w.forEach(([c, v]) => { S(c); S(v); }); S(x.e); }
  };
  const R = r => {
    if (!r || typeof r !== 'object') return;
    scalarsOf(r).forEach(S);
    if (r.k === 'distinct') r.cols.forEach(inc);
    else if (r.k === 'union') r.picks.forEach(ps => ps.forEach(inc));
    else if (r.k === 'shared') r.picks.forEach(inc);
    kids(r).forEach(R);
  };
  R(rel);
  if (extraScalar) S(extraScalar);
  return counts;
}

// Match an equality conjunct between a left-side column/expr and a right-side expr.
function matchEq(e, isLeft, isRight) {
  const isKeyOp = (e.k === 'op' && e.op === 'eqs') || (e.k === 'pop' && e.op === 'key');
  const isEqOp = e.k === 'pop' && e.op === 'eq';
  if (!isKeyOp && !isEqOp) return null;
  const [l, r] = e.a;
  if (isLeft(l) && isRight(r) && l.t === r.t && SUPPORTED_TYPES.has(l.t)) return { x: l, a: r, isKeyOp };
  if (isLeft(r) && isRight(l) && r.t === l.t && SUPPORTED_TYPES.has(r.t)) return { x: r, a: l, isKeyOp };
  return null;
}

// Collect the transitive subset of root.defs referenced by `rel`, preserving root.defs order.
function defsUsed(rel, allDefs) {
  if (!allDefs?.length) return [];
  const used = new Set();
  const S = x => {
    if (!x || typeof x !== 'object') return;
    if (x.k === 'exists') { R(x.rel); return; }
    if (x.k === 'op' || x.k === 'fn' || x.k === 'pop') x.a.forEach(S);
    else if (x.k === 'case') { x.w.forEach(([c, v]) => { S(c); S(v); }); S(x.e); }
  };
  const R = r => {
    if (!r || typeof r !== 'object') return;
    if (r.k === 'shared' && !used.has(r.def)) { used.add(r.def); R(r.def.rel); }
    scalarsOf(r).forEach(S);
    kids(r).forEach(R);
  };
  R(rel);
  return allDefs.filter(d => used.has(d));
}

export function applyProbes(root, { compileProbe, probes, maxKeys = 1000 }) {
  const hasAnswer = probes instanceof Map ? k => probes.has(k) : k => Object.hasOwn(probes, k);
  const getAnswer = probes instanceof Map ? k => probes.get(k) : k => probes[k];
  const uncached = new Map(); // key -> { key, kind: 'keys', type, sql }
  const totalRefs = countRefs(root);
  let changed = false;

  // Compile a closed probe relation selecting distinct values of `a` (filtering out NULL for `=`).
  function probeFor(innerRel, a, isKeyOp) {
    const keyCol = P.newCol('k', a.t);
    const base = isKeyOp ? innerRel : P.select(innerRel, P.notNull(a));
    const proj = P.projectAs(base, [{ col: keyCol, expr: a }]);
    const dist = P.distinct(proj);
    const probePlan = P.output(dist, [{ name: 'k', expr: P.ref(keyCol), cast: null }], [], defsUsed(dist, root.defs));
    const sql = compileProbe(probePlan);
    const key = `keys:${hash64(sql)}`;
    if (!hasAnswer(key)) {
      if (!uncached.has(key)) uncached.set(key, { key, kind: 'keys', type: a.t, sql });
      return null;
    }
    return getAnswer(key);
  }

  // Pattern A: closed single-key EXISTS conjunct on select(src, pred).
  function tryExists(src, c) {
    if (c.k !== 'exists' || c.rel.k !== 'select') return null;
    const mine = new Set(src.cols), R = c.rel.src, theirs = new Set(R.cols);
    if ([...free(R)].some(col => mine.has(col))) return null;
    const isMine = e => e.k === 'ref' && mine.has(e.col);
    const isTheirs = e => refsOf(e).size > 0 && [...refsOf(e)].every(col => theirs.has(col)) && !hasExists(e);
    const eqs = [], rest = [];
    for (const e of conjuncts(c.rel.pred)) {
      const m = matchEq(e, isMine, isTheirs);
      if (m) eqs.push(m); else rest.push(e);
    }
    if (eqs.length !== 1) return null;
    const inner = rest.length ? P.select(R, P.and(rest)) : R;
    if (!isProbeable(inner)) return null;
    const { x, a, isKeyOp } = eqs[0];
    const answer = probeFor(inner, a, isKeyOp);
    if (answer === null) return { handled: true, pred: c };
    const { exact, pred } = buildPred(x, isKeyOp, answer, maxKeys);
    if (!pred) return { handled: true, pred: c };
    changed = true;
    return { handled: true, pred: exact ? pred : P.and([pred, c]) };
  }

  // Pattern B: closed selective INNER JOIN with a single key equality (either side selective).
  function tryInnerJoin(r) {
    if (r.k !== 'join' || r.kind !== 'inner' || !r.on) return null;
    const attempt = (targetSide) => {
      const dim = targetSide === 'right' ? r.right : r.left;
      const fact = targetSide === 'right' ? r.left : r.right;
      const factSet = new Set(fact.cols), dimSet = new Set(dim.cols);
      const isFact = e => e.k === 'ref' && factSet.has(e.col);
      const isDim = e => refsOf(e).size > 0 && [...refsOf(e)].every(col => dimSet.has(col)) && !hasExists(e);
      const eqs = [], factOnly = [], dimOnly = [], other = [];
      for (const e of conjuncts(r.on)) {
        const m = matchEq(e, isFact, isDim);
        if (m) { eqs.push(m); continue; }
        const rs = refsOf(e);
        if ([...rs].every(c => factSet.has(c)) && !hasExists(e)) factOnly.push(e);
        else if ([...rs].every(c => dimSet.has(c)) && !hasExists(e)) dimOnly.push(e);
        else other.push(e);
      }
      if (eqs.length !== 1) return null;
      const innerDim = dimOnly.length ? P.select(dim, P.and(dimOnly)) : dim;
      if (!isProbeable(innerDim)) return null;

      const { x, a, isKeyOp } = eqs[0];
      const answer = probeFor(innerDim, a, isKeyOp);
      const factNext = R(fact);
      if (answer === null) {
        if (factNext === fact) return r;
        return targetSide === 'right' ? P.join('inner', factNext, dim, r.on) : P.join('inner', dim, factNext, r.on);
      }

      const { exact, pred } = buildPred(x, isKeyOp, answer, maxKeys);
      if (!pred) {
        if (factNext === fact) return r;
        return targetSide === 'right' ? P.join('inner', factNext, dim, r.on) : P.join('inner', dim, factNext, r.on);
      }

      const local = countLocalRefs(dim, r.on);
      const dimUnused = dim.cols.every(c => (totalRefs.get(c) ?? 0) === (local.get(c) ?? 0));
      const canDropDim = exact && dimUnused && !other.length && a.k === 'ref' && uniqueOn(innerDim, a.col);

      changed = true;
      if (canDropDim) {
        const filteredFact = P.select(factNext, factOnly.length ? P.and([pred, ...factOnly]) : pred);
        const cols = targetSide === 'right'
          ? [...factNext.cols.map(c => ({ col: c, expr: P.ref(c) })), ...dim.cols.map(c => ({ col: c, expr: { k: 'lit', v: null, t: c.t, nn: false } }))]
          : [...dim.cols.map(c => ({ col: c, expr: { k: 'lit', v: null, t: c.t, nn: false } })), ...factNext.cols.map(c => ({ col: c, expr: P.ref(c) }))];
        return P.projectAs(filteredFact, cols);
      }
      const filteredFact = P.select(factNext, pred);
      return targetSide === 'right' ? P.join('inner', filteredFact, dim, r.on) : P.join('inner', dim, filteredFact, r.on);
    };
    return attempt('right') ?? attempt('left');
  }

  const R = r => {
    if (!r || typeof r !== 'object') return r;
    if (r.k === 'join') {
      const rewritten = tryInnerJoin(r);
      if (rewritten) return rewritten;
    }
    if (r.k === 'select') {
      const src = R(r.src);
      const out = [];
      let mod = false;
      for (const c of conjuncts(r.pred)) {
        const res = tryExists(src, c);
        if (res) {
          if (res.pred !== c) mod = true;
          out.push(res.pred);
        } else {
          out.push(c);
        }
      }
      if (!mod && src === r.src) return r;
      return P.select(src, P.and(out));
    }
    return mapKids(r, R);
  };

  for (const d of root.defs ?? []) d.rel = R(d.rel);
  const next = { ...root, src: R(root.src) };
  return {
    plan: changed ? prune(next) : next,
    probes: [...uncached.values()],
  };
}

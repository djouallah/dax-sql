// FLOAT cannot carry NaN or infinity. Evaluate their consumers before SQL turns a
// zero denominator into NULL, without reserving any finite number as a sentinel.
import * as P from '../plan.js';
import { mapKids, mapScalars } from '../passes/decorrelate.js';

const compare = new Map([
  ['eq', (a, b) => a === b], ['ne', (a, b) => a !== b],
  ['gt', (a, b) => a > b], ['ge', (a, b) => a >= b],
  ['lt', (a, b) => a < b], ['le', (a, b) => a <= b],
]);
const literal = (v, t) => ({ k: 'lit', v, t, nn: true });
const tiny = n => n !== 0 && Math.abs(n) < 2 ** -1022;

function number(x, constants) {
  if (x.k === 'ref') return constants.get(x.col);
  if (x.k === 'lit' && typeof x.v === 'number' && (x.t === 'double' || (x.t === 'int' && Number.isSafeInteger(x.v)))) return x.v;
  if (x.k !== 'pop') return undefined;
  if (x.op === 'cast' && x.to === x.a[0].t) return number(x.a[0], constants);
  if (x.t !== 'double') return undefined;
  if (x.op === 'coalesce') return number(x.a[0], constants);
  if (x.op !== 'div' && x.op !== 'mul') return undefined;
  const a = number(x.a[0], constants), b = number(x.a[1], constants);
  if (a === undefined || b === undefined) return undefined;
  return x.op === 'div' ? a / b : a * b;
}

function fold(x, constants) {
  const [l, r] = x.a;
  if (x.op === 'defined' && x.name === 'general_number' && l.k === 'lit' && l.t === 'double'
      && l.v != null && (tiny(l.v) || Math.abs(l.v) >= 1e308)) {
    return literal(l.v.toExponential(14).replace(/\.?0+e/, 'e').replace('e', 'E'), 'string');
  }
  if (x.op === 'mul' && x.t === 'double' && Object.is(number(x, constants), 0)
      && number(l, constants) && number(r, constants)) return literal(0, 'double');
  if ((x.op === 'isnull' || x.op === 'notnull') && l.t === 'double') {
    const n = number(l, constants);
    if (n !== undefined && !Number.isFinite(n)) return x.op === 'isnull' ? P.FALSE : P.TRUE;
  }
  if (!compare.has(x.op) || (l.t !== 'double' && r.t !== 'double')) return null;
  const a = number(l, constants), b = number(r, constants);
  if (a !== undefined && b !== undefined && (!Number.isFinite(a) || !Number.isFinite(b) || tiny(a) || tiny(b))) {
    return compare.get(x.op)(a, b) ? P.TRUE : P.FALSE;
  }
  // A signed quotient compared to a finite bound. Keep ordinary division (and
  // NULL numerators) unchanged; only the zero-denominator branch is special.
  const reverse = r.op === 'div';
  const q = reverse ? r : l, bound = reverse ? a : b;
  if (q.op !== 'div' || !Number.isFinite(bound) || q.a[1].op !== 'coalesce' || q.a[1].a.length !== 2 || q.a[1].a[1].v !== 0) return null;
  const n = number(q.a[0], constants);
  if (!Number.isFinite(n)) return null;
  const yes = reverse ? compare.get(x.op)(bound, n / 0) : compare.get(x.op)(n / 0, bound);
  const zero = P.cmp('eq', q.a[1], literal(0, 'int'));
  return { k: 'case', w: [[zero, literal(yes, 'bool')]], e: x, t: 'bool', nn: x.nn };
}

// The 37-place row-dependent FIXED expansion exceeds Fabric's expression limit.
// Restrict only that dispatch, not constant formats or arbitrary long CASEs.
function fixedByRow(x) {
  return x.w.length > 23 && x.e?.name === 'error' && x.e.a[0]?.v === `FIXED with more than ${x.w.length - 1} decimal places does not work yet`
    && x.w.every(([c, v], i) => c.op === (i ? 'eq' : 'le') && c.a[1].v === i && v.name === 'format_number');
}

export function prepareTsql(plan) {
  let changed = false;
  const visit = rel => {
    const r = mapKids(rel, visit);
    // Only carry constants from the immediately preceding projection. A join
    // between the two could have supplied a blank instead.
    const constants = new Map();
    if (r.src?.k === 'project') for (const i of r.src.items) {
      if (i.expr.t !== 'double') continue;
      const n = number(i.expr, constants);
      if (n !== undefined && !Number.isFinite(n)) constants.set(i.col, n);
    }
    const scalar = x => {
      if (x.k === 'case') {
        if (fixedByRow(x)) {
          changed = true;
          x = { ...x, w: x.w.slice(0, 23), e: { ...x.e, a: [literal('FIXED with more than 22 decimal places does not work yet', 'string')] } };
        }
        return { ...x, w: x.w.map(([c, v]) => [scalar(c), scalar(v)]), e: x.e && scalar(x.e) };
      }
      if (x.k !== 'pop') return x;
      const value = fold(x, constants);
      if (value) { changed = true; return value; }
      return x.a.length ? { ...x, a: x.a.map(scalar) } : x;
    };
    return mapScalars(r, scalar);
  };
  for (const d of plan.defs ?? []) d.rel = visit(d.rel);
  const out = visit(plan);
  return changed ? out : plan;
}

import * as ir from '../ir.js';
import { semantic, unsupported } from '../errors.js';
import { isDesc } from './aggregate.js';

const signatures = {
  'NORM.DIST': [4], 'NORM.INV': [3], 'NORM.S.DIST': [2], 'NORM.S.INV': [1],
  'EXPON.DIST': [3], 'POISSON.DIST': [3], 'T.DIST': [3], 'T.DIST.2T': [2],
  'T.DIST.RT': [2], 'T.INV': [2], 'T.INV.2T': [2], 'CHISQ.DIST': [3],
  'CHISQ.DIST.RT': [2], 'CHISQ.INV': [2], 'CHISQ.INV.RT': [2],
  'BETA.DIST': [4, 6], 'BETA.INV': [3, 5], 'CONFIDENCE.NORM': [3], 'CONFIDENCE.T': [3],
};

function arity(name, args, min, max = min) {
  if (args.length < min || args.length > max || args.slice(0, min).some(a => a.k === 'empty'))
    throw semantic(`${name} requires ${min === max ? min : `${min} to ${max}`} arguments`);
}

const dist = Object.fromEntries(Object.entries(signatures).map(([name, [min, max]]) => [name, (c, args, env) => {
  arity(name, args, min, max);
  const a = args.map((x, i) => x.k === 'empty' ? ir.lit(i === min ? 0 : 1) : c.scalar(x, env));
  return ir.fn(`dax_${name.toLowerCase().replaceAll('.', '_')}`, a, 'double');
}]));

const nonblank = x => ir.op('not', ir.fn('isblank', [x], 'bool', { nn: true }));
const item = (name, expr) => ({ name, expr });
const dbl = x => x.t === 'double' ? x : ir.fn('cast', [x, ir.lit('double')], 'double', { strict: true });

function geomean(iterator) {
  return (c, args, env) => {
    arity(iterator ? 'GEOMEANX' : 'GEOMEAN', args, iterator ? 2 : 1);
    const col = iterator ? null : c.modelColumn(args[0], env);
    const src = col ? c.scan(col.table, env.ctx) : c.table(args[0], env), row = ir.rowOf(src);
    let x = col ? ir.col(row, col) : c.scalar(args[1], c.iter(env, row));
    // A number on some rows and text on others: the text left out, as a blank is (Power BI:
    // limits-geomeanx-mixed-types).
    if (x.t === 'variant' && x.k === 'case' && [...x.w.map(w => w[1]), x.e].every(v => ir.isNum(v.t) || v.t === 'string' || v.t === 'blank')) {
      const num = v => (v.t === 'string' ? ir.lit(null, 'double') : dbl(v));
      x = ir.kase(x.w.map(([cond, v]) => [cond, num(v)]), num(x.e), 'double');
    }
    if (x.t === 'variant') throw unsupported('GEOMEANX of a variant expression');
    if (!ir.isNum(x.t)) return ir.lit(null, 'double');
    // The product's root, of the values' sizes: a negative product's root negative where the
    // count is odd, DAX's error where it is even (Power BI: GEOMEANX({-2, -8}, [Value]) is 4,
    // of {-1, 2, 4} -2, of {-1, 2} an error).
    // (A zero's log none: the mean is 0 then, below, and LN(0) raises on an engine that errs on a
    // value that is not finite, as T-SQL does with ANSI_WARNINGS on.)
    const log = ir.kase([[ir.op('ne', x, ir.lit(0)), ir.fn('ln', [ir.fn('abs', [x], 'double', { strict: true })], 'double', { strict: true })]], ir.BLANK, 'double');
    const odd = v => ir.op('eq', ir.fn('mod', [v, ir.lit(2)], 'int', { strict: true }), ir.lit(1));
    const negatives = ir.agg('count0', src, row, ir.kase([[ir.op('lt', x, ir.lit(0)), ir.lit(1)]], ir.BLANK, 'int'), 'int');
    const count = ir.agg('count0', src, row, x, 'int');
    const name = iterator ? 'GEOMEANX' : 'GEOMEAN';
    const size = ir.fn('exp', [ir.agg('avg', src, row, log, 'double')], 'double', { strict: true });
    const mean = ir.kase([
      [ir.op('and', odd(negatives), odd(count)), ir.op('sub', ir.lit(0, 'double'), size)],
      [odd(negatives), ir.fn('error', [ir.lit(`An argument of function '${name}' has the wrong data type or the result is too large or too small.`, 'string')], 'double')],
    ], size, 'double');
    // A zero among the values makes it 0, a negative one with it too (Power BI:
    // GEOMEANX(GENERATESERIES(-1, 1), [Value]) is 0).
    const zeros = ir.agg('count0', src, row, ir.kase([[ir.op('eqs', x, ir.lit(0)), ir.lit(1)]], ir.BLANK, 'int'), 'int');
    return ir.kase([[ir.op('gt', zeros, ir.lit(0)), ir.lit(0, 'double')]], mean, 'double');
  };
}

function rankEq(c, args, env) {
  arity('RANK.EQ', args, 2, 3);
  const value = c.scalar(args[0], env), col = c.modelColumn(args[1], env);
  const src = c.scan(col.table, env.ctx), row = ir.rowOf(src), x = ir.col(row, col);
  const ord = args[2], gt = ir.op('gt', x, value), lt = ir.op('lt', x, value);
  const before = !ord || ['empty', 'num', 'bool'].includes(ord.k) || (ord.k === 'name' && /^(ASC|DESC)$/i.test(ord.name))
    ? (isDesc(ord, true) ? gt : lt) : ir.kase([[c.scalar(ord, env), lt]], gt, 'bool');
  const ahead = ir.op('and', nonblank(x), before);
  const count = test => ir.agg('count0', src, row, ir.kase([[test, ir.lit(1)]], ir.BLANK, 'int'), 'int');
  const found = ir.op('and', nonblank(value), ir.op('gt', count(ir.op('eqs', x, value)), ir.lit(0)));
  return ir.kase([[found, ir.op('add', count(ahead), ir.lit(1))]], ir.BLANK, 'int');
}

function endValue(desc) {
  return (c, args, env) => {
    arity(desc ? 'LASTNONBLANKVALUE' : 'FIRSTNONBLANKVALUE', args, 2);
    let src;
    if (args[0].k === 'col') {
      const col = c.modelColumn(args[0], env);
      src = ir.values(col.table, env.ctx, [col], (t, ctx) => c.scan(t, ctx), c.blankRowRels(col.table).length > 0);
    } else {
      src = c.table(args[0], env);
      if (src.cols.length !== 1) throw semantic('expected a single-column table');
      if (!src.cols[0].lineage) throw unsupported('FIRST/LASTNONBLANKVALUE without a model column lineage');
      src = ir.distinct(src);
    }
    const row = ir.rowOf(src, 'table');
    const inner = { ...env, ctx: c.transitionRow(env.ctx, row) };
    const value = c.scalar(args[1], inner);
    const pairs = ir.project(src, row, [ir.itemOf(row, 0), item('value', value)]);
    // (A blank value of the column is none, as MIN and MAX take none: only the values' own.)
    const p = ir.rowOf(pairs), kept = ir.filter(pairs, p, ir.op('and', nonblank(ir.col(p, 0)), nonblank(ir.col(p, 1))));
    const r = ir.rowOf(kept);
    const top = { k: 'topn', src: kept, row: r, n: ir.lit(1), order: [{ expr: ir.col(r, 0), desc }], cols: kept.cols };
    const one = ir.rowOf(top);
    return ir.agg('min', top, one, ir.col(one, 1), value.t);
  };
}

// An intercept flag: a constant TRUE or FALSE (undefined: none given, or not a constant).
function flagOf(a) {
  if (a?.k === 'bool') return a.v;
  if (a?.k === 'call' && /^(TRUE|FALSE)$/.test(a.fn) && !a.args.length) return a.fn === 'TRUE';
}

// Least squares of y over the predictors xs, the rows where none is blank. Center the
// observations before forming the normal equations (avoids subtracting two large raw second
// moments for data far from zero); solve them by the cofactors of their matrix (Cramer).
function regression(src, row, y, xs, intercept) {
  const k = xs.length;
  const pairs = ir.project(src, row, [...xs.map((x, i) => item(`x${i}`, dbl(x))), item('y', dbl(y))]);
  const p = ir.rowOf(pairs), kept = pairs.cols.map((_, i) => nonblank(ir.col(p, i)));
  const data = ir.filter(pairs, p, kept.reduce((a, b) => ir.op('and', a, b)));
  const r = ir.rowOf(data), X = xs.map((_, i) => ir.col(r, i)), Y = ir.col(r, k);
  const agg = (f, e, t = 'double') => ir.agg(f, data, r, e, t);
  const zero = ir.lit(0, 'double');
  const sub = (a, b) => ir.op('sub', a, b), mul = (a, b) => ir.op('mul', a, b), add = (a, b) => ir.op('add', a, b);
  const center = v => sub(v, intercept ? agg('avg', v) : zero);
  const dX = X.map(center), dY = center(Y);
  // The moments: n, the means, the predictors' cross products (i <= j), each with y, y with y.
  const names = ['n', ...X.map((_, i) => `m${i}`), 'my'], aggs = [agg('count0', X[0], 'int'), ...X.map(v => intercept ? agg('avg', v) : zero), intercept ? agg('avg', Y) : zero];
  for (let i = 0; i < k; i++) for (let j = i; j < k; j++) { names.push(`s${i}_${j}`); aggs.push(agg('sum', mul(dX[i], dX[j]))); }
  X.forEach((_, i) => { names.push(`s${i}y`); aggs.push(agg('sum', mul(dX[i], dY))); });
  names.push('yy'); aggs.push(agg('sum', mul(dY, dY)));
  const moments = ir.rowsTable(names, [aggs]);
  const mr = ir.rowOf(moments), m = Object.fromEntries(names.map((name, i) => [name, ir.col(mr, i)]));
  const S = (i, j) => m[`s${Math.min(i, j)}_${Math.max(i, j)}`];
  // Products with 1 (null) left out: one predictor's is the plain quotient of its moments.
  const times = (a, b) => a === null ? b : b === null ? a : mul(a, b);
  // A determinant of the rows and columns left (Laplace along its first row); of none, 1.
  const minor = (rowsLeft, colsLeft) => {
    if (!rowsLeft.length) return null;
    const [r0, ...rr] = rowsLeft;
    let out;
    colsLeft.forEach((col, c) => {
      const term = times(S(r0, col), minor(rr, colsLeft.filter(x => x !== col)));
      out = out === undefined ? term : c % 2 ? sub(out, term) : add(out, term);
    });
    return out;
  };
  const all = [...Array(k).keys()];
  const D = minor(all, all);
  // The cofactor of (i, j): the sign of i + j by the determinant without row i and column j.
  const cof = (i, j) => {
    const v = minor(all.filter(x => x !== i), all.filter(x => x !== j));
    return (i + j) % 2 ? (v === null ? ir.lit(-1, 'double') : ir.op('neg', v)) : v;
  };
  const div = (a, b) => ir.fn('divide', [a ?? ir.lit(1, 'double'), b], 'double');
  const sqrt = a => ir.fn('sqrt', [a], 'double', { strict: true });
  const sumOf = terms => terms.reduce((a, b) => add(a, b));
  const slopes = all.map(i => div(sumOf(all.map(j => times(cof(i, j), m[`s${j}y`]))), D));
  const ss = sumOf(all.map(i => mul(slopes[i], m[`s${i}y`])));
  const residual = ir.fn('greatest', [zero, sub(m.yy, ss)], 'double');
  const df = sub(m.n, ir.lit(k + (intercept ? 1 : 0))), variance = ir.kase([[ir.op('gt', df, ir.lit(0)), div(residual, df)]], ir.BLANK);
  const means = all.map(i => m[`m${i}`]);
  const shift = sumOf(all.map(i => mul(slopes[i], means[i])));
  const lever = div(sumOf(all.flatMap(i => all.map(j => times(cof(i, j), i === j ? mul(means[i], means[i]) : mul(means[i], means[j]))))), D);
  return ir.project(moments, mr, [
    // Through the origin (const FALSE), no intercept: Power BI has no column for it
    // (adv-fn-linest-no-constant).
    ...slopes.map((b, i) => item(`Slope${i + 1}`, b)), ...(intercept ? [item('Intercept', sub(m.my, shift))] : []),
    ...all.map(i => item(`StandardErrorSlope${i + 1}`, sqrt(div(times(variance, cof(i, i)), D)))),
    ...(intercept ? [item('StandardErrorIntercept', sqrt(mul(variance, add(div(ir.lit(1), m.n), lever))))] : []),
    item('CoefficientOfDetermination', div(ss, m.yy)), item('StandardError', sqrt(variance)),
    item('FStatistic', div(k === 1 ? ss : ir.op('div', ss, ir.lit(k, 'double')), variance)), item('DegreesOfFreedom', df),
    item('RegressionSumOfSquares', ss), item('ResidualSumOfSquares', residual),
  ]);
}

// LINESTX(table, y, x1, .., [const]): y and the xs of each of the table's rows.
function linestX(c, args, env) {
  const given = flagOf(args.at(-1)), n = args.length - (given === undefined ? 0 : 1);
  // (Its last argument the constant flag, no x is left: LINEST(y, FALSE).)
  if (n < 3) throw semantic(`LINESTX requires at least 3 arguments besides its constant flag`);
  const src = c.table(args[0], env), row = ir.rowOf(src), inner = c.iter(env, row);
  const xs = args.slice(2, n).map(a => c.scalar(a, inner));
  return regression(src, row, c.scalar(args[1], inner), xs, given ?? true);
}

// LINEST(y, x1, .., [const]): columns of one table, its rows in the filter context.
function linest(c, args, env) {
  const given = flagOf(args.at(-1)), n = args.length - (given === undefined ? 0 : 1);
  // (Its last argument the constant flag, no x is left: LINEST(y, FALSE).)
  if (n < 2) throw semantic(`LINEST requires at least 2 arguments besides its constant flag`);
  const cols = args.slice(0, n).map(a => c.modelColumn(a, env));
  if (cols.some(col => col.table !== cols[0].table)) throw unsupported('LINEST of columns of several tables');
  const src = c.scan(cols[0].table, env.ctx), row = ir.rowOf(src);
  return regression(src, row, ir.col(row, cols[0]), cols.slice(1).map(col => ir.col(row, col)), given ?? true);
}

const duckOnly = handlers => Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [name, (c, args, env) => {
  if (!c.writes(name)) throw unsupported(`function ${name}`);
  return handler(c, args, env);
}]));
export const statistical = duckOnly({ ...dist, GEOMEAN: geomean(false), GEOMEANX: geomean(true), 'RANK.EQ': rankEq,
  FIRSTNONBLANKVALUE: endValue(false), LASTNONBLANKVALUE: endValue(true) });
export const statisticalTables = duckOnly({ LINESTX: linestX, LINEST: linest });

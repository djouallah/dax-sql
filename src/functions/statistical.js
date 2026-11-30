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
    const log = ir.fn('ln', [x], 'double', { strict: true });
    return ir.fn('exp', [ir.agg('avg', src, row, log, 'double')], 'double', { strict: true });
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
    const p = ir.rowOf(pairs), kept = ir.filter(pairs, p, nonblank(ir.col(p, 1)));
    const r = ir.rowOf(kept);
    const top = { k: 'topn', src: kept, row: r, n: ir.lit(1), order: [{ expr: ir.col(r, 0), desc }], cols: kept.cols };
    const one = ir.rowOf(top);
    return ir.agg('min', top, one, ir.col(one, 1), value.t);
  };
}

// One predictor: center the paired observations before forming the normal equations. This
// avoids subtracting two large raw second moments for data far from zero.
function linestX(c, args, env) {
  const flag = args[3];
  const boolCall = flag?.k === 'call' && /^(TRUE|FALSE)$/.test(flag.fn) && !flag.args.length;
  if (args.length > 4 || (args.length === 4 && flag.k !== 'bool' && !boolCall))
    throw unsupported('LINESTX with multiple predictors or a nonliteral intercept flag');
  arity('LINESTX', args, 3, 4);
  const intercept = boolCall ? flag.fn === 'TRUE' : flag?.v ?? true;
  const src = c.table(args[0], env), row = ir.rowOf(src), inner = c.iter(env, row);
  const pairs = ir.project(src, row, [item('x', dbl(c.scalar(args[2], inner))), item('y', dbl(c.scalar(args[1], inner)))]);
  const p = ir.rowOf(pairs), data = ir.filter(pairs, p, ir.op('and', nonblank(ir.col(p, 0)), nonblank(ir.col(p, 1))));
  const r = ir.rowOf(data), x = ir.col(r, 0), y = ir.col(r, 1);
  const agg = (f, e, t = 'double') => ir.agg(f, data, r, e, t);
  const zero = ir.lit(0, 'double');
  const mx = intercept ? agg('avg', x) : zero, my = intercept ? agg('avg', y) : zero;
  const sub = (a, b) => ir.op('sub', a, b), mul = (a, b) => ir.op('mul', a, b);
  const dx = sub(x, mx), dy = sub(y, my);
  const moments = ir.rowsTable(['n', 'mx', 'my', 'xx', 'xy', 'yy'], [[agg('count0', x, 'int'), mx, my,
    agg('sum', mul(dx, dx)), agg('sum', mul(dx, dy)), agg('sum', mul(dy, dy))]]);
  const mr = ir.rowOf(moments), [n, ax, ay, xx, xy, yy] = moments.cols.map((_, i) => ir.col(mr, i));
  const div = (a, b) => ir.fn('divide', [a, b], 'double');
  const sqrt = a => ir.fn('sqrt', [a], 'double', { strict: true });
  const slope = div(xy, xx), ss = mul(slope, xy);
  const residual = ir.fn('greatest', [zero, sub(yy, ss)], 'double');
  const df = sub(n, ir.lit(intercept ? 2 : 1)), variance = ir.kase([[ir.op('gt', df, ir.lit(0)), div(residual, df)]], ir.BLANK);
  return ir.project(moments, mr, [
    item('Slope1', slope), item('Intercept', intercept ? sub(ay, mul(slope, ax)) : zero),
    item('StandardErrorSlope1', sqrt(div(variance, xx))),
    item('StandardErrorIntercept', intercept ? sqrt(mul(variance, ir.op('add', div(ir.lit(1), n), div(mul(ax, ax), xx)))) : zero),
    item('CoefficientOfDetermination', div(ss, yy)), item('StandardError', sqrt(variance)),
    item('FStatistic', div(ss, variance)), item('DegreesOfFreedom', df), item('RegressionSumOfSquares', ss),
    item('ResidualSumOfSquares', residual),
  ]);
}

const duckOnly = handlers => Object.fromEntries(Object.entries(handlers).map(([name, handler]) => [name, (c, args, env) => {
  if (!c.options.duckdbSemantics) throw unsupported(`function ${name}`);
  return handler(c, args, env);
}]));
export const statistical = duckOnly({ ...dist, GEOMEAN: geomean(false), GEOMEANX: geomean(true), 'RANK.EQ': rankEq,
  FIRSTNONBLANKVALUE: endValue(false), LASTNONBLANKVALUE: endValue(true) });
export const statisticalTables = duckOnly({ LINESTX: linestX });

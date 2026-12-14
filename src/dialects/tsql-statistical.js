// DAX's distributions (dax_norm_dist, ...) as T-SQL writes them: Lanczos's 9-term log-gamma
// (to 1e-15), fixed-depth backward Horner series + Legendre continued fraction for incomplete
// gamma, paired Gautschi continued fraction for incomplete beta (zero GENERATE_SERIES, zero
// subqueries), Wichura's AS 241 rational approximation for normal quantiles, and 4 Newton steps
// in a flat CROSS APPLY + OPENJSON pipeline so Fabric neither expands projections exponentially
// nor plans correlated TVFs on column inputs.
import { NAN } from './tsql-math.js';

const fl = x => `CAST(${x} AS FLOAT)`;
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
const HALF_LOG_2PI = 0.9189385332046727;
const lgPos = x => `(${HALF_LOG_2PI} + (${x} - 0.5) * LOG(GREATEST(${x} + 6.5, 1e-300)) - (${x} + 6.5) + LOG(${LANCZOS[0]}${LANCZOS.slice(1).map((c, i) => ` + ${c} / (${x} + ${i})`).join('')}))`;
const lgamma = x => {
  const s = `LEAST(GREATEST(${x}, 1e-15), 0.499999999999999)`;
  return `CASE WHEN ${x} >= 0.5 THEN ${lgPos(`GREATEST(${x}, 0.5)`)} ELSE LOG(PI() / SIN(PI() * ${s})) - ${lgPos(`(1 - ${s})`)} END`;
};

class StageBuilder {
  constructor(args) {
    this.stages = [];
    this.cur = [];
    this.n = 0;
    this.b = 0;
    this.rawArgs = args.map(fl);
    this.args = this.once(this.rawArgs, 'a');
  }
  cols(exprs, p = 'c') {
    const names = exprs.map(() => `st_${p}${++this.n}`);
    this.cur.push(exprs.map((e, i) => `${fl(e)} AS ${names[i]}`).join(', '));
    return names;
  }
  flushCols() {
    if (!this.cur.length) return;
    let sub = `(SELECT ${this.cur[0]}) AS st_b${++this.b}`;
    for (let i = 1; i < this.cur.length; i++) sub = `(SELECT *, ${this.cur[i]} FROM ${sub}) AS st_b${++this.b}`;
    this.stages.push(`* FROM ${sub}`);
    this.cur = [];
  }
  once(exprs, p = 'o') {
    this.flushCols();
    const names = exprs.map(() => `st_${p}${++this.n}`);
    const json = `CONCAT('[[', ${exprs.map(e => `ISNULL(CONVERT(VARCHAR(40), ${fl(e)}, 3), 'null')`).join(", ',', ")}, ']]')`;
    const cols = names.map((nm, i) => `${nm} FLOAT '$[${i}]'`).join(', ');
    this.stages.push(`TOP (1) * FROM OPENJSON(${json}) WITH (${cols})`);
    return names;
  }
  finish(body) {
    this.flushCols();
    let from = `(SELECT ${this.stages[0]}) AS st_s0`;
    for (let i = 1; i < this.stages.length; i++) from += ` CROSS APPLY (SELECT ${this.stages[i]}) AS st_s${i}`;
    return `(SELECT ${body} FROM ${from})`;
  }
  finishLift(body, src, rid) {
    this.flushCols();
    let from = `${src} AS _s`;
    for (let i = 0; i < this.stages.length; i++) from += ` CROSS APPLY (SELECT ${this.stages[i]}) AS st_s${i}`;
    return `SELECT _s.${rid}, CAST(${body} AS FLOAT) AS val FROM ${from}`;
  }
  finishLocal(body, inCte, rid, argCols) {
    this.flushCols();
    const s0 = argCols.map((c, i) => `_s.${c} AS ${this.args[i]}`).join(', ');
    let from = `${inCte} AS _s CROSS APPLY (SELECT ${s0}) AS st_s0`;
    for (let i = 1; i < this.stages.length; i++) from += ` CROSS APPLY (SELECT ${this.stages[i]}) AS st_s${i}`;
    return `SELECT _s.${rid}, CAST(${body} AS FLOAT) AS val FROM ${from}`;
  }
}

const lg = (b, v) => { const [x] = b.cols([v], 'lgx'); return b.cols([lgamma(x)], 'lg')[0]; };

// Regularized incomplete gamma tail: P(a, x) when !upper, Q(a, x) when upper.
// Below a + 1: backward Horner power series (clamped to Xp <= A + 1 so untaken branch evaluation
// never overflows). At or above a + 1: backward Legendre continued fraction (clamped to Xq >= A + 1
// so denominators stay strictly positive). Unrolled in 4 scalar Compute-Scalar chunks (zero TVFs).
// Regularized incomplete gamma tail: P(a, x) when !upper, Q(a, x) when upper.
// Below a + 1: backward Horner power series (clamped to Xp <= A + 1 so untaken branch evaluation
// never overflows). At or above a + 1: backward Legendre continued fraction (clamped to Xq >= A + 1
// so d0 >= 2 and every denominator d0 + 2i + sq > 1 is strictly positive with single evaluation).
function gammaTail(b, a, x, upper = false, lgA = null) {
  const [A, X] = b.cols([`GREATEST(${a}, 1e-15)`, `CASE WHEN (${x}) > 0 THEN LEAST(${x}, 1e300) ELSE 1e0 END`], 'g');
  const lgaExpr = lgA ?? `(${lgamma(A)})`;
  const [cA, cX, front, Xp, d0] = b.once([
    A, X,
    `EXP(LEAST(GREATEST(${A} * LOG(${X}) - ${X} - ${lgaExpr}, -745), 700))`,
    `LEAST(${X}, ${A} + 1e0)`,
    `GREATEST(${X}, ${A} + 1e0) + 1e0 - ${A}`,
  ], 'gf');
  let sp = '1e0', sq = '0e0';
  for (const [hi, lo] of [[48, 25], [24, 1]]) {
    for (let i = hi; i >= lo; i--) {
      sp = `(1 + ${Xp} * ${sp} / (${cA} + ${i}))`;
      sq = `(${i} * (${cA} - ${i}) / (${d0} + ${2 * i} + ${sq}))`;
    }
    [sp, sq] = b.once([sp, sq], 'gs');
  }
  const p = `LEAST(${front} / ${cA} * ${sp}, 1e0)`;
  const q = `LEAST(GREATEST(${front} / (${d0} + ${sq}), 0e0), 1e0)`;
  return `(CASE WHEN (${x}) <= 0 THEN ${upper ? '1e0' : '0e0'} WHEN ${cX} < ${cA} + 1e0 THEN ${upper ? `1e0 - ${p}` : p} ELSE ${upper ? q : `1e0 - ${q}`} END)`;
}
const gammaP = (b, a, x, lgA = null) => gammaTail(b, a, x, false, lgA);

// I_x(a, b) of 0 < x < 1: paired Gautschi continued fraction on the rapidly converging side
// x <= (a + 1) / (a + b + 2), where Worpitzky's bound keeps every convergent strictly > 0.2.
function betaCDF(b, a, bb, x, lgC = null) {
  const ba = `GREATEST(${a}, 1e-15)`, bb0 = `GREATEST(${bb}, 1e-15)`;
  const turn = `((${ba} + 1e0) / (${ba} + ${bb0} + 2e0))`;
  const cond = `((${x}) > ${turn})`;
  const [flip, A, B, X, ab] = b.once([
    `CASE WHEN ${cond} THEN 1 ELSE 0 END`,
    `CASE WHEN ${cond} THEN ${bb0} ELSE ${ba} END`,
    `CASE WHEN ${cond} THEN ${ba} ELSE ${bb0} END`,
    `CASE WHEN (${x}) <= 0 OR (${x}) >= 1 THEN 0.5e0 * ${turn} WHEN ${cond} THEN 1e0 - (${x}) ELSE (${x}) END`,
    `${ba} + ${bb0}`,
  ], 'b');
  const lgcExpr = lgC ?? `((${lgamma(ab)}) - (${lgamma(A)}) - (${lgamma(B)}))`;
  const [pref] = b.cols([
    `EXP(LEAST(GREATEST(${lgcExpr} + ${A} * LOG(${X}) + ${B} * LOG(1e0 - ${X}), -745), 700))`,
  ], 'bp');
  let cf = '1e0';
  for (const [hi, lo] of [[20, 11], [10, 1]]) {
    for (let m = hi; m >= lo; m--) {
      const even = `(${m} * (${B} - ${m}) * ${X} / ((${A} + ${2 * m - 1}) * (${A} + ${2 * m})))`;
      const odd = `(-(${A} + ${m - 1}) * (${ab} + ${m - 1}) * ${X} / ((${A} + ${2 * m - 2}) * (${A} + ${2 * m - 1})))`;
      cf = `(1 + ${odd} / (1 + ${even} / ${cf}))`;
    }
    [cf] = b.once([cf], 'bcf');
  }
  const tail = `LEAST(GREATEST(${pref} / (${A} * ${cf}), 0e0), 1e0)`;
  return `(CASE WHEN (${x}) <= 0 THEN 0e0 WHEN (${x}) >= 1 THEN 1e0 ELSE ${flip} + (1 - 2 * ${flip}) * ${tail} END)`;
}

const phi = (b, z) => {
  const [vz] = b.cols([z], 'pz');
  const q = `0.5e0 * ${gammaTail(b, '0.5e0', `(${vz} * ${vz} / 2)`, true)}`;
  return `(CASE WHEN ${vz} < 0 THEN 0e0 ELSE 1e0 END + CASE WHEN ${vz} < 0 THEN 1e0 ELSE -1e0 END * (${q}))`;
};
const pdfNormal = z => `(EXP(-0.5 * ${z} * ${z}) / SQRT(2 * PI()))`;

// Wichura's Algorithm AS 241 (PPND16, 1988): inverse of the standard normal CDF to 1.1e-16
// across 0 < p < 1 with rational polynomials and no series.
const WA = [3.3871328727963666080e0, 1.3314166789178437745e2, 1.9715909503065514427e3, 1.3731693765509461125e4, 4.5921953931549871457e4, 6.7265770927008700853e4, 3.3430575583588128105e4, 2.5090809287301226727e3];
const WB = [1.0, 4.2313330701600911252e1, 6.8718700749205790830e2, 5.3941960214247511077e3, 2.1213794301586595867e4, 3.9307895800092710610e4, 2.8729085735721942674e4, 5.2264952788528545610e3];
const WC = [1.42343711074968357734e0, 4.63033784615654529590e0, 5.76949722146069140550e0, 3.64784832476320460504e0, 1.27045825245236838258e0, 2.41780725177450611770e-1, 2.27238449892691845833e-2, 7.74545014278341407640e-4];
const WD = [1.0, 2.05319162663775882187e0, 1.67638483018380384940e0, 6.89767334985100004550e-1, 1.48103976427480074590e-1, 1.51986665636164571966e-2, 5.47593808499534494600e-4, 1.05075007164441684324e-9];
const WE = [6.65790464350110377720e0, 5.46378491116411436990e0, 1.78482653991729133580e0, 2.96560571828504891230e-1, 2.65321895265761230930e-2, 1.24266094738807843860e-3, 2.71155556874348757815e-5, 2.01033439929228813265e-7];
const WF = [1.0, 5.99832206555887937690e-1, 1.36929880922735805310e-1, 1.48753612908506148525e-2, 7.86869131145613259100e-4, 1.84631831751005468180e-5, 1.42151175831644588870e-7, 2.04426310338993978564e-15];
const polyAsc = (cs, x) => [...cs].reverse().slice(1).reduce((acc, c) => `(${acc} * ${x} + ${c})`, String(cs[cs.length - 1]));
function normalInv(b, p) {
  const [vp] = b.cols([`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`], 'np');
  const [q, r] = b.cols([`${vp} - 0.5`, `SQRT(-LOG(CASE WHEN ${vp} < 0.5 THEN ${vp} ELSE 1 - ${vp} END))`], 'nq');
  const [cvp, cq, cr, r0, r1, r2, sgn] = b.once([vp, q, r, `GREATEST(0.180625 - ${q} * ${q}, 0)`, `GREATEST(${r} - 1.6, 0)`, `GREATEST(${r} - 5.0, 0)`, `CASE WHEN ${q} < 0 THEN -1e0 ELSE 1e0 END`], 'nr');
  const [z] = b.once([`CASE WHEN ${cvp} = 0.5 THEN 0e0
    WHEN ABS(${cq}) <= 0.425 THEN ${cq} * ${polyAsc(WA, r0)} / ${polyAsc(WB, r0)}
    WHEN ${cr} <= 5.0 THEN ${sgn} * ${polyAsc(WC, r1)} / ${polyAsc(WD, r1)}
    ELSE ${sgn} * ${polyAsc(WE, r2)} / ${polyAsc(WF, r2)} END`], 'ni');
  return z;
}

const domain = (test, expr) => `CASE WHEN ${test} THEN ${expr} ELSE ${NAN} END`;

const emitters = {
  norm_dist: (b, [x, m, s, cum]) => {
    const [z] = b.cols([`(${x} - ${m}) / NULLIF(${s}, 0)`], 'ndz');
    const c = phi(b, z);
    return domain(`${s} > 0`, `CASE WHEN ${cum} <> 0 THEN ${c} ELSE ${pdfNormal(z)} / ${s} END`);
  },
  norm_inv: (b, [p, m, s]) => {
    const z = normalInv(b, p);
    return domain(`${p} > 0 AND ${p} < 1 AND ${s} > 0`, `(${m} + ${s} * ${z})`);
  },
  expon_dist: (_b, [x, rate, cum]) => domain(`${x} >= 0 AND ${rate} > 0`, `CASE WHEN ${cum} <> 0 THEN 1 - EXP(-${rate} * ${x}) ELSE ${rate} * EXP(-${rate} * ${x}) END`),
  poisson_dist: (b, [x, mean, cum]) => {
    const [k] = b.cols([`ROUND(${x}, 0)`], 'pk');
    const gq = gammaTail(b, `(${k} + 1)`, mean, true);
    const lgk = lg(b, `GREATEST(${k} + 1, 1)`);
    return domain(`${x} >= 0 AND ${mean} >= 0`, `CASE WHEN ${mean} = 0 THEN CASE WHEN ${cum} <> 0 OR ${k} = 0 THEN 1e0 ELSE 0e0 END
      WHEN ${cum} <> 0 THEN ${gq} ELSE EXP(${k} * LOG(GREATEST(${mean}, 1e-300)) - ${mean} - ${lgk}) END`);
  },
  beta_dist: (b, [v, a, bb, cum, lo = '0e0', hi = '1e0']) => {
    const [span, x, sa, sb] = b.cols([`NULLIF(${hi} - ${lo}, 0)`, `(${v} - ${lo}) / NULLIF(${hi} - ${lo}, 0)`, `GREATEST(${a}, 1e-15)`, `GREATEST(${bb}, 1e-15)`], 'bd');
    const [lgC] = b.cols([`(${lgamma(`(${sa} + ${sb})`)} - (${lgamma(sa)}) - (${lgamma(sb)}))`], 'blgc');
    const c = betaCDF(b, sa, sb, x, lgC);
    return domain(`${a} > 0 AND ${bb} > 0 AND ${hi} > ${lo} AND ${v} BETWEEN ${lo} AND ${hi}`,
      `CASE WHEN ${cum} <> 0 THEN ${c}
        WHEN ${x} = 0 THEN CASE WHEN ${a} = 1 THEN ${bb} / ${span} WHEN ${a} > 1 THEN 0e0 ELSE ${NAN} END
        WHEN ${x} = 1 THEN CASE WHEN ${bb} = 1 THEN ${a} / ${span} WHEN ${bb} > 1 THEN 0e0 ELSE ${NAN} END
        ELSE EXP((${a} - 1) * LOG(GREATEST(${x}, 1e-300)) + (${bb} - 1) * LOG(GREATEST(1 - ${x}, 1e-300)) + ${lgC}) / ${span} END`);
  },
  confidence_norm: (b, [alpha, sd, n]) => {
    const z = normalInv(b, `(1 - ${alpha} / 2)`);
    return domain(`${alpha} > 0 AND ${alpha} < 1 AND ${sd} > 0 AND ROUND(${n}, 0) >= 1`,
      `(${z} * ${sd} / SQRT(GREATEST(ROUND(${n}, 0), 1)))`);
  },
};
emitters.norm_s_dist = (b, [x, cum]) => emitters.norm_dist(b, [x, '0e0', '1e0', cum]);
emitters.norm_s_inv = (b, [p]) => emitters.norm_inv(b, [p, '0e0', '1e0']);

const tTails = (b, x, df, lgC = null) => betaCDF(b, `(${df} / 2)`, '0.5e0', `(${df} / (${df} + ${x} * ${x}))`, lgC);
const tCDF = (b, x, df, rt = false, lgC = null) => {
  const cmp = `${x} ${rt ? '>=' : '<'} 0`;
  return `(CASE WHEN ${cmp} THEN 0e0 ELSE 1e0 END + CASE WHEN ${cmp} THEN 0.5e0 ELSE -0.5e0 END * ${tTails(b, x, df, lgC)})`;
};
const tPDFMaker = (b, df) => {
  // lgC = lgamma((df + 1)/2) - lgamma(df/2) - lgamma(0.5); lgamma(0.5) = 0.5 * LOG(PI()).
  const [lgD] = b.once([`(${lgamma(`((${df} + 1) / 2)`)}) - (${lgamma(`(${df} / 2)`)})`], 'tlgd');
  const [lgC, lgDiff] = b.once([`${lgD} - 0.5 * LOG(PI())`, `${lgD} - 0.5 * LOG(${df} * PI())`], 'tlg');
  return { lgC, pdf: x => `EXP(${lgDiff} - ((${df} + 1) / 2) * LOG(1 + ${x} * ${x} / ${df}))` };
};
for (const name of ['t_dist', 't_dist_rt', 't_dist_2t']) {
  emitters[name] = (b, [x, degrees, cum]) => {
    const [df, sdf] = b.cols([`ROUND(${degrees}, 0)`, `GREATEST(ROUND(${degrees}, 0), 1)`], 'tdf');
    const { lgC, pdf } = tPDFMaker(b, sdf);
    if (name === 't_dist_2t') return domain(`${df} >= 1 AND ${x} >= 0`, tTails(b, x, sdf, lgC));
    const rt = name === 't_dist_rt', cdf = tCDF(b, x, sdf, rt, lgC);
    return domain(`${df} >= 1`, rt ? cdf : `CASE WHEN ${cum} <> 0 THEN ${cdf} ELSE ${pdf(x)} END`);
  };
}
for (const name of ['chisq_dist', 'chisq_dist_rt']) {
  emitters[name] = (b, [x, degrees, cum]) => {
    const [df, a] = b.cols([`ROUND(${degrees}, 0)`, `GREATEST(ROUND(${degrees}, 0), 1) / 2`], 'cdf');
    const rt = name === 'chisq_dist_rt';
    const lga = lg(b, a);
    const cdf = gammaTail(b, a, `(${x} / 2)`, rt, lga);
    const pdf = `CASE WHEN ${x} = 0 THEN CASE WHEN ${df} = 2 THEN 0.5e0 WHEN ${df} > 2 THEN 0e0 ELSE ${NAN} END
      ELSE 0.5 * EXP((${a} - 1) * LOG(GREATEST(${x} / 2, 1e-300)) - ${x} / 2 - ${lga}) END`;
    return domain(`${df} BETWEEN 1 AND 1e10 AND ${x} >= 0`, rt ? cdf : `CASE WHEN ${cum} <> 0 THEN ${cdf} ELSE ${pdf} END`);
  };
}

// --- inverses: 2 Halley cubic steps in a flat CROSS APPLY + OPENJSON chain -----------------

function halley(b, x0, p, F, f, rFn, space = 'x', steps = 2) {
  const to = { x: x => x, log: x => `LOG(GREATEST(${x}, 1e-300))`, logit: x => `LOG(LEAST(GREATEST(${x}, 1e-300), 1 - 1e-16) / (1 - LEAST(GREATEST(${x}, 1e-300), 1 - 1e-16)))` }[space];
  const from = { x: u => u, log: u => `EXP(LEAST(GREATEST(${u}, -700), 700))`, logit: u => `(1 / (1 + EXP(-LEAST(GREATEST(${u}, -700), 36))))` }[space];
  const dxdu = { x: () => '1e0', log: x => x, logit: x => `(${x} * (1 - ${x}))` }[space];
  let [u] = b.once([to(x0)], 'hu');
  let [x] = b.cols([from(u)], 'hx');
  for (let i = 0; i < steps; i++) {
    const fx = F(x);
    const [d, r] = b.cols([`COALESCE((${fx} - ${p}) / NULLIF(${f(x)} * ${dxdu(x)}, 0), 0)`, rFn(x)], 'hd');
    const denom = `(1 - 0.5 * ${d} * ${r})`;
    const unext = `(${u} - CASE WHEN ${denom} > 0.25 AND ${denom} < 4 THEN ${d} / ${denom} ELSE ${d} END)`;
    [u] = b.once([unext], 'hu');
    [x] = b.cols([from(u)], 'hx');
  }
  return x;
}

// Student-t quantile: exact closed forms for df = 1, 2; Hill's Algorithm 396 (1970) start + 2 Halley
// cubic steps for df >= 3 (~6e-14 max relative error across all df and tails).
function tInv(b, p, df) {
  const [vp] = b.cols([`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`], 'tp');
  const z = normalInv(b, vp);
  const [ha, hb, hq] = b.once([`1 / GREATEST(${df} - 0.5, 0.5)`, `48 * POWER(GREATEST(${df} - 0.5, 0.5), 2)`, `2 * LEAST(${vp}, 1 - ${vp})`], 'th');
  const [hc0, hzn] = b.cols([`((20700 * ${ha} / ${hb} - 98) * ${ha} - 16) * ${ha} + 96.36`, `ABS(${z})`], 'th');
  const [hd, hc0b] = b.once([`((94.5 / (${hb} + ${hc0}) - 3) / ${hb} + 1) * SQRT(${ha} * PI() / 2) * ${df}`, hc0], 'th');
  const [hy0, hc1] = b.once([
    `POWER(GREATEST(${hd} * ${hq}, 1e-300), 2 / ${df})`,
    `${hc0b} + CASE WHEN ${df} < 5 THEN 0.3 * (${df} - 4.5) * (${hzn} + 0.6) ELSE 0e0 END + (((0.05 * ${hd} * ${hzn} - 5) * ${hzn} - 7) * ${hzn} - 2) * ${hzn} + ${hb}`,
  ], 'th');
  const [hya] = b.once([`${ha} * POWER((((((0.4 * ${hzn} + 6.3) * ${hzn} + 36) * ${hzn} + 94.5) / ${hc1} - ${hzn} - 3) / ${hb} + 1) * ${hzn}, 2)`], 'th');
  const hyBig = `CASE WHEN ${hya} > 0.002 THEN EXP(LEAST(${hya}, 700)) - 1 ELSE 0.5 * ${hya} * ${hya} + ${hya} END`;
  const hySm = `((1 / NULLIF(((${df} + 6) / (${df} * GREATEST(${hy0}, 1e-300)) - 0.089 * ${hd} - 0.822) * (${df} + 2) * 3, 0) + 0.5 / (${df} + 4)) * ${hy0} - 1) * (${df} + 1) / (${df} + 2) + 1 / GREATEST(${hy0}, 1e-300)`;
  const t0 = `(CASE WHEN ${vp} < 0.5 THEN -1e0 ELSE 1e0 END * SQRT(GREATEST(${df} * CASE WHEN ${hy0} > 0.05 + ${ha} THEN ${hyBig} ELSE ${hySm} END, 0)))`;
  const { lgC, pdf } = tPDFMaker(b, df);
  const res = halley(b, t0, vp, x => tCDF(b, x, df, false, lgC), pdf, x => `(-(${df} + 1) * ${x} / (${df} + ${x} * ${x}))`, 'x', 2);
  return `CASE WHEN ${p} = 0.5 THEN 0e0 WHEN ${df} = 1 THEN TAN(PI() * (${vp} - 0.5)) WHEN ${df} = 2 THEN (2 * ${vp} - 1) / SQRT(2 * ${vp} * (1 - ${vp})) ELSE ${res} END`;
}

// Chi-squared quantile: exact closed forms for k = 1 (Z^2) and k = 2 (-2 ln(1-p)); Wilson-Hilferty
// + small-p power start + 2 Halley cubic steps in log space for k >= 3.
function chisqInv(b, p, k) {
  const [vp, a] = b.once([`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, `${k} / 2`], 'cp');
  const z = normalInv(b, `CASE WHEN ${k} = 1 THEN 0.5 + 0.5 * ${vp} ELSE ${vp} END`);
  const [lga, wh] = b.once([lgamma(a), `1 - 2 / (9 * ${k}) + ${z} * SQRT(2 / (9 * ${k}))`], 'clga');
  const xSm = `(2 * EXP(LEAST(GREATEST((LOG(${vp}) + LOG(${a}) + ${lga}) / ${a}, -700), 700)))`;
  const x0 = `CASE WHEN ${wh} > 0.3 THEN ${k} * POWER(${wh}, 3) ELSE ${xSm} END`;
  const res = halley(b, x0, vp, x => gammaP(b, a, `(${x} / 2)`, lga), x => `(0.5 * EXP((${a} - 1) * LOG(GREATEST(${x} / 2, 1e-300)) - ${x} / 2 - ${lga}))`, x => `(${a} - ${x} / 2)`, 'log', 2);
  return `CASE WHEN ${k} = 1 THEN ${z} * ${z} WHEN ${k} = 2 THEN -2 * LOG(1 - ${vp}) ELSE ${res} END`;
}

function betaInv(b, p, a, bb) {
  const [vp, sa, sb] = b.once([`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, `GREATEST(${a}, 1e-15)`, `GREATEST(${bb}, 1e-15)`], 'bp');
  const [t, mt, mu, lgC] = b.once([
    `SQRT(-2 * LOG(CASE WHEN ${vp} < 0.5 THEN ${vp} ELSE 1 - ${vp} END))`,
    `EXP(${sa} * LOG(${sa} / (${sa} + ${sb}))) / ${sa}`,
    `EXP(${sb} * LOG(${sb} / (${sa} + ${sb}))) / ${sb}`,
    `(${lgamma(`(${sa} + ${sb})`)} - (${lgamma(sa)}) - (${lgamma(sb)}))`,
  ], 'bt');
  const [z, h] = b.once([
    `CASE WHEN ${vp} < 0.5 THEN -1e0 ELSE 1e0 END * ((2.30753 + ${t} * 0.27061) / (1 + ${t} * (0.99229 + ${t} * 0.04481)) - ${t})`,
    `2 / (1 / GREATEST(2 * ${sa} - 1, 1e-15) + 1 / GREATEST(2 * ${sb} - 1, 1e-15))`,
  ], 'bz');
  const al = `((${z} * ${z} - 3) / 6)`;
  const big = `(${sa} / (${sa} + ${sb} * EXP(2 * (${z} * SQRT(GREATEST(${al} + ${h}, 0)) / ${h} - (1 / GREATEST(2 * ${sb} - 1, 1e-15) - 1 / GREATEST(2 * ${sa} - 1, 1e-15)) * (${al} + 5e0 / 6 - 2 / (3 * ${h}))))))`;
  const small = `CASE WHEN ${vp} < ${mt} / (${mt} + ${mu}) THEN POWER(GREATEST(${sa} * (${mt} + ${mu}) * ${vp}, 1e-300), 1 / ${sa}) ELSE 1 - POWER(GREATEST(${sb} * (${mt} + ${mu}) * (1 - ${vp}), 1e-300), 1 / ${sb}) END`;
  const [x0] = b.once([`LEAST(GREATEST(CASE WHEN ${sa} >= 1 AND ${sb} >= 1 THEN ${big} ELSE ${small} END, 1e-300), 1 - 1e-16)`], 'bx0');
  const pdf = x => `EXP((${sa} - 1) * LOG(GREATEST(${x}, 1e-300)) + (${sb} - 1) * LOG(GREATEST(1 - ${x}, 1e-300)) + ${lgC})`;
  return halley(b, x0, vp, x => betaCDF(b, sa, sb, x, lgC), pdf, x => `(${sa} * (1 - ${x}) - ${sb} * ${x})`, 'logit', 2);
}

Object.assign(emitters, {
  t_inv: (b, [p, degrees]) => {
    const [df, sdf] = b.cols([`ROUND(${degrees}, 0)`, `GREATEST(ROUND(${degrees}, 0), 1)`], 'tdf');
    const res = tInv(b, p, sdf);
    return domain(`${df} >= 1 AND ${p} > 0 AND ${p} < 1`, res);
  },
  t_inv_2t: (b, [p, degrees]) => {
    const [df, sdf] = b.cols([`ROUND(${degrees}, 0)`, `GREATEST(ROUND(${degrees}, 0), 1)`], 'tdf');
    const res = tInv(b, `(1 - ${p} / 2)`, sdf);
    return domain(`${df} >= 1 AND ${p} > 0 AND ${p} <= 1`, `CASE WHEN ${p} = 1 THEN 0e0 ELSE ${res} END`);
  },
  chisq_inv: (b, [p, degrees]) => {
    const [k, sk] = b.cols([`ROUND(${degrees}, 0)`, `GREATEST(ROUND(${degrees}, 0), 1)`], 'ck');
    const res = chisqInv(b, p, sk);
    return domain(`${k} BETWEEN 1 AND 1e10 AND ${p} >= 0 AND ${p} < 1`, `CASE WHEN ${p} = 0 THEN 0e0 ELSE ${res} END`);
  },
  chisq_inv_rt: (b, [p, degrees]) => {
    const [k, sk] = b.cols([`ROUND(${degrees}, 0)`, `GREATEST(ROUND(${degrees}, 0), 1)`], 'ck');
    const res = chisqInv(b, `(1 - ${p})`, sk);
    return domain(`${k} BETWEEN 1 AND 1e10 AND ${p} > 0 AND ${p} <= 1`, `CASE WHEN ${p} = 1 THEN 0e0 ELSE ${res} END`);
  },
  beta_inv: (b, [p, a, bb, lo = '0e0', hi = '1e0']) => {
    const res = betaInv(b, p, a, bb);
    return domain(`${p} > 0 AND ${p} <= 1 AND ${a} > 0 AND ${bb} > 0 AND ${hi} > ${lo}`,
      `CASE WHEN ${p} = 1 THEN ${hi} ELSE ${lo} + (${hi} - ${lo}) * ${res} END`);
  },
  confidence_t: (b, [alpha, sd, n]) => {
    const [size, ssz] = b.cols([`ROUND(${n}, 0)`, `GREATEST(ROUND(${n}, 0), 2)`], 'csz');
    const res = tInv(b, `(1 - ${alpha} / 2)`, `(${ssz} - 1)`);
    return domain(`${alpha} > 0 AND ${alpha} < 1 AND ${sd} > 0 AND ${size} >= 2`, `(${res} * ${sd} / SQRT(${ssz}))`);
  },
});

// The DAX functions written here (the others are not: Compiler.writes refuses them).
export const STATISTICAL = ['NORM.DIST', 'NORM.INV', 'NORM.S.DIST', 'NORM.S.INV', 'EXPON.DIST', 'POISSON.DIST', 'BETA.DIST',
  'CONFIDENCE.NORM', 'T.DIST', 'T.DIST.RT', 'T.DIST.2T', 'CHISQ.DIST', 'CHISQ.DIST.RT', 'T.INV', 'T.INV.2T', 'CHISQ.INV', 'CHISQ.INV.RT',
  'BETA.INV', 'CONFIDENCE.T'];

export function statisticalSQL(_d, name, args) {
  const emit = Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) return null;
  const b = new StageBuilder(args);
  return b.finish(emit(b, b.args));
}

export function liftStatistical(name, args, src, rid, alias, addCte) {
  const emit = Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) throw new Error(`tsql-statistical: unknown lifted function ${name}`);
  const b = new StageBuilder(args);
  const body = emit(b, b.args);
  const cte = alias('st');
  const rawSql = b.finishLift(body, src, rid);
  addCte({ name: cte, sql: rawSql });
  return {
    cte, col: 'val', recursive: false,
    local: { cte, src, rid, rawSql, argExprs: b.rawArgs, localSql: (inCte, argCols) => b.finishLocal(body, inCte, rid, argCols) },
  };
}

// DAX's distributions (dax_norm_dist, ...) as T-SQL writes them: duckdb-statistical.js's, with
// what Fabric's SQL endpoint has. T-SQL has no loop (Fabric: no recursive CTE) and no log-gamma,
// so a continued fraction evaluated backwards is none: the incomplete gamma and beta are power
// series, a row each of GENERATE_SERIES (each term the one before times a ratio: a window's
// running sum of their logarithms), and log-gamma is Lanczos's approximation (g = 7, nine
// terms: to 1e-15). An inverse is Newton's steps on its CDF from an approximation (the normal's
// Acklam's, to 1e-9; Cornish-Fisher's for t, Wilson-Hilferty's for chi-squared, Numerical
// Recipes' for beta), each step's value computed once (solid).
import { NAN } from './tsql-math.js';

const fl = x => `CAST(${x} AS FLOAT)`;
const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
const HALF_LOG_2PI = 0.9189385332046727;
// log Γ(x) of x >= 0.5, x a name (read many times).
const lgPos = x => `(${HALF_LOG_2PI} + (${x} - 0.5) * LOG(${x} + 6.5) - (${x} + 6.5) + LOG(${LANCZOS[0]}${LANCZOS.slice(1).map((c, i) => ` + ${c} / (${x} + ${i})`).join('')}))`;
// log Γ(x) of any x > 0 (below 0.5 by the reflection: Γ(x)Γ(1 - x) = π / sin(πx)), x a name.
const lgamma = x => `CASE WHEN ${x} >= 0.5 THEN ${lgPos(x)} ELSE LOG(PI() / SIN(PI() * ${x})) - ${lgPos(`(1 - ${x})`)} END`;
// log Γ of a value, named once.
const lg = (d, v) => d.bind([v], lgamma);

// The sum of a series over n = 0 .. count of closed-form terms `term` (n a name, @n): bounded by
// a constant literal stop (4096) with WHERE value <= count so Fabric Polaris sees exact compile-time
// cardinality instead of an unbounded dynamic BIGINT TVF.
function series(count, term) {
  const n = 'CAST(value AS FLOAT)';
  return `(SELECT COALESCE(SUM(dax_t), 0) FROM (SELECT ${term.replaceAll('@n', n)} AS dax_t
    FROM GENERATE_SERIES(CAST(0 AS BIGINT), CAST(4096 AS BIGINT)) WHERE value <= ${count}) AS dax_s)`;
}

// P(a, x), the regularized lower incomplete gamma: e^-x x^a sum x^n / Γ(a + n + 1).
// They rise to n near x and fall after; x + 10 sqrt(x) + 50 of them leave none past 1e-17.
// (a > 0 and n >= 0 give a + n + 1 >= 1 > 0.5, so lgPos applies directly; of x = 0, none.)
const gammaP = (d, a, x) => d.bind([a, x], (a, x) => d.bind([`LOG(NULLIF(${x}, 0))`], lnx =>
  series(`CEILING(LEAST(${x} + 10 * SQRT(${x}) + 50, 4096))`,
    `EXP((${a} + @n) * ${lnx} - ${x} - ${lgPos(`(${a} + @n + 1)`)})`)));

// I_x(a, b) of 0 < x < 1, the regularized incomplete beta: x^a (1 - x)^b sum Γ(a + b + n) /
// (Γ(a + n + 1) Γ(b)) x^n, each term closed-form by Lanczos with no window sort.
const betaS = (d, a, b, x) => d.bind([`${a} + ${b}`, `LOG(${x})`, `${a} * LOG(${x}) + ${b} * LOG(1 - ${x}) - ${lg(d, b)}`], (ab, lnx, base) =>
  series(`CEILING(LEAST(45 / -${lnx} + 3 * ${ab} + 50, 4096))`,
    `EXP(${base} + @n * ${lnx} + ${lgamma(`(${ab} + @n)`)} - ${lgPos(`(${a} + @n + 1)`)})`));
// One series, on the side of the mean where it converges fast: past it, 1 - I_(1-x)(b, a). (x
// outside 0 to 1 reads 1/2 in the series, whose value is not taken.)
function betaCDF(d, a, b, x) {
  return d.bind([a, b, x], (a, b, x) => d.bind([`CASE WHEN ${x} > (${a} + 1) / (${a} + ${b} + 2) THEN 1 ELSE 0 END`], flip =>
    d.bind([`CASE WHEN ${flip} = 1 THEN ${b} ELSE ${a} END`, `CASE WHEN ${flip} = 1 THEN ${a} ELSE ${b} END`,
      `CASE WHEN ${x} <= 0 OR ${x} >= 1 THEN 0.5e0 WHEN ${flip} = 1 THEN 1 - ${x} ELSE ${x} END`], (A, B, X) => d.bind([betaS(d, A, B, X)], v =>
      `CASE WHEN ${x} <= 0 THEN 0e0 WHEN ${x} >= 1 THEN 1e0 WHEN ${flip} = 1 THEN 1 - ${v} ELSE ${v} END`))));
}

// The standard normal's CDF: 1/2 + sign(z) P(1/2, z^2 / 2) / 2.
const phi = (d, z) => d.bind([z], z => `(0.5 + SIGN(${z}) * 0.5 * ${gammaP(d, '0.5e0', `(${z} * ${z} / 2)`)})`);
const pdfNormal = z => `(EXP(-0.5 * ${z} * ${z}) / SQRT(2 * PI()))`;

// Wichura's Algorithm AS 241 (PPND16, 1988): inverse of the standard normal CDF to 1.1e-16
// (full IEEE 754 double precision) across 0 < p < 1 with rational polynomials and no series.
const WA = [3.3871328727963666080e0, 1.3314166789178437745e2, 1.9715909503065514427e3, 1.3731693765509461125e4, 4.5921953931549871457e4, 6.7265770927008700853e4, 3.3430575583588128105e4, 2.5090809287301226727e3];
const WB = [1.0, 4.2313330701600911252e1, 6.8718700749205790830e2, 5.3941960214247511077e3, 2.1213794301586595867e4, 3.9307895800092710610e4, 2.8729085735721942674e4, 5.2264952788528545610e3];
const WC = [1.42343711074968357734e0, 4.63033784615654529590e0, 5.76949722146069140550e0, 3.64784832476320460504e0, 1.27045825245236838258e0, 2.41780725177450611770e-1, 2.27238449892691845833e-2, 7.74545014278341407640e-4];
const WD = [1.0, 2.05319162663775882187e0, 1.67638483018380384940e0, 6.89767334985100004550e-1, 1.48103976427480074590e-1, 1.51986665636164571966e-2, 5.47593808499534494600e-4, 1.05075007164441684324e-9];
const WE = [6.65790464350110377720e0, 5.46378491116411436990e0, 1.78482653991729133580e0, 2.96560571828504891230e-1, 2.65321895265761230930e-2, 1.24266094738807843860e-3, 2.71155556874348757815e-5, 2.01033439929228813265e-7];
const WF = [1.0, 5.99832206555887937690e-1, 1.36929880922735805310e-1, 1.48753612908506148525e-2, 7.86869131145613259100e-4, 1.84631831751005468180e-5, 1.42151175831644588870e-7, 2.04426310338993978564e-15];
const polyAsc = (cs, x) => [...cs].reverse().slice(1).reduce((acc, c) => `(${acc} * ${x} + ${c})`, String(cs[cs.length - 1]));
function normalInv(d, p) {
  return d.bind([`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`], p =>
    d.bind([`(${p} - 0.5)`, `SQRT(-LOG(CASE WHEN ${p} < 0.5 THEN ${p} ELSE 1 - ${p} END))`], (q, r) =>
      d.bind([`(0.180625 - ${q} * ${q})`, `(${r} - 1.6)`, `(${r} - 5.0)`, `CASE WHEN ${q} < 0 THEN -1e0 ELSE 1e0 END`], (r0, r1, r2, sgn) =>
        `CASE WHEN ${p} = 0.5 THEN 0e0
          WHEN ABS(${q}) <= 0.425 THEN ${q} * ${polyAsc(WA, r0)} / ${polyAsc(WB, r0)}
          WHEN ${r} <= 5.0 THEN ${sgn} * ${polyAsc(WC, r1)} / ${polyAsc(WD, r1)}
          ELSE ${sgn} * ${polyAsc(WE, r2)} / ${polyAsc(WF, r2)} END`)));
}

const domain = (test, expr) => `CASE WHEN ${test} THEN ${expr} ELSE ${NAN} END`;

const emitters = {
  norm_dist: (d, [x, m, s, cum]) => domain(`${s} > 0`, d.bind([`(${x} - ${m}) / ${s}`], z =>
    `CASE WHEN ${cum} <> 0 THEN ${phi(d, z)} ELSE ${pdfNormal(z)} / ${s} END`)),
  norm_inv: (d, [p, m, s]) => domain(`${p} > 0 AND ${p} < 1 AND ${s} > 0`, `(${m} + ${s} * ${normalInv(d, p)})`),
  expon_dist: (d, [x, rate, cum]) => domain(`${x} >= 0 AND ${rate} > 0`, `CASE WHEN ${cum} <> 0 THEN 1 - EXP(-${rate} * ${x}) ELSE ${rate} * EXP(-${rate} * ${x}) END`),
  poisson_dist: (d, [x, mean, cum]) => domain(`${x} >= 0 AND ${mean} >= 0`, d.bind([`ROUND(${x}, 0)`], k => `CASE WHEN ${mean} = 0 THEN CASE WHEN ${cum} <> 0 OR ${k} = 0 THEN 1e0 ELSE 0e0 END
    WHEN ${cum} <> 0 THEN 1 - ${gammaP(d, `(${k} + 1)`, mean)} ELSE EXP(${k} * LOG(${mean}) - ${mean} - ${lg(d, `${k} + 1`)}) END`)),
  beta_dist: (d, [v, a, b, cum, lo = '0e0', hi = '1e0']) => domain(`${a} > 0 AND ${b} > 0 AND ${hi} > ${lo} AND ${v} BETWEEN ${lo} AND ${hi}`,
    d.bind([`(${v} - ${lo}) / (${hi} - ${lo})`], x => `CASE WHEN ${cum} <> 0 THEN ${betaCDF(d, a, b, x)}
    WHEN ${x} = 0 THEN CASE WHEN ${a} = 1 THEN ${b} / (${hi} - ${lo}) WHEN ${a} > 1 THEN 0e0 ELSE ${NAN} END
    WHEN ${x} = 1 THEN CASE WHEN ${b} = 1 THEN ${a} / (${hi} - ${lo}) WHEN ${b} > 1 THEN 0e0 ELSE ${NAN} END
    ELSE EXP((${a} - 1) * LOG(${x}) + (${b} - 1) * LOG(1 - ${x}) + ${lg(d, `${a} + ${b}`)} - ${lg(d, a)} - ${lg(d, b)}) / (${hi} - ${lo}) END`)),
  confidence_norm: (d, [alpha, sd, n]) => domain(`${alpha} > 0 AND ${alpha} < 1 AND ${sd} > 0 AND ROUND(${n}, 0) >= 1`,
    `(${normalInv(d, `(1 - ${alpha} / 2)`)} * ${sd} / SQRT(GREATEST(ROUND(${n}, 0), 1)))`),
};
emitters.norm_s_dist = (d, [x, cum]) => emitters.norm_dist(d, [x, '0e0', '1e0', cum]);
emitters.norm_s_inv = (d, [p]) => emitters.norm_inv(d, [p, '0e0', '1e0']);
// Student's t: the two tails beyond |x| (by the incomplete beta), its CDF and density.
const tTails = (d, x, df) => betaCDF(d, `(${df} / 2)`, '0.5e0', `(${df} / (${df} + ${x} * ${x}))`);
const tCDF = (d, x, df, rt = false) => d.bind([`(0.5 * ${tTails(d, x, df)})`], v => `CASE WHEN ${x} ${rt ? '>=' : '<'} 0 THEN ${v} ELSE 1 - ${v} END`);
const tPDF = (d, x, df) => `EXP(${lg(d, `(${df} + 1) / 2`)} - ${lg(d, `${df} / 2`)} - 0.5 * LOG(${df} * PI()) - ((${df} + 1) / 2) * LOG(1 + ${x} * ${x} / ${df}))`;
for (const name of ['t_dist', 't_dist_rt', 't_dist_2t']) {
  emitters[name] = (d, [x, degrees, cum]) => d.bind([`ROUND(${degrees}, 0)`], df => {
    if (name === 't_dist_2t') return domain(`${df} >= 1 AND ${x} >= 0`, tTails(d, x, df));
    const rt = name === 't_dist_rt';
    return domain(`${df} >= 1`, rt ? tCDF(d, x, df, true) : `CASE WHEN ${cum} <> 0 THEN ${tCDF(d, x, df)} ELSE ${tPDF(d, x, df)} END`);
  });
}
for (const name of ['chisq_dist', 'chisq_dist_rt']) {
  emitters[name] = (d, [x, degrees, cum]) => d.bind([`ROUND(${degrees}, 0)`], df => d.bind([`(${df} / 2)`], a => {
    const lower = gammaP(d, a, `(${x} / 2)`);
    const pdf = `CASE WHEN ${x} = 0 THEN CASE WHEN ${df} = 2 THEN 0.5e0 WHEN ${df} > 2 THEN 0e0 ELSE ${NAN} END
      ELSE 0.5 * EXP((${a} - 1) * LOG(${x} / 2) - ${x} / 2 - ${lg(d, a)}) END`;
    return domain(`${df} BETWEEN 1 AND 1e10 AND ${x} >= 0`, name === 'chisq_dist_rt' ? `(1 - ${lower})` : `CASE WHEN ${cum} <> 0 THEN ${lower} ELSE ${pdf} END`);
  }));
}

// --- inverses: Newton's steps from an approximation, on the CDF and its density ------------

const STEPS = 4;
// x such that F(x) = p: from x0, each step x - (F(x) - p) / f(x); in the logarithm of x (on 0 to
// infinity) or its logit (on 0 to 1), where a step stays in the range: u - (F - p) / (f dx/du).
// A value computed once, as an aggregate of its one row: the optimizer writes a value a step reads
// into each place the step reads it, which, step after step, is past Fabric's expression limit.
const solid = v => `(SELECT MAX(dax_u) FROM (SELECT ${v} AS dax_u) AS dax_o)`;
function newton(d, x0, p, F, f, space = 'x') {
  const to = { x: x => x, log: x => `LOG(${x})`, logit: x => `LOG(${x} / (1 - ${x}))` }[space];
  const from = { x: u => u, log: u => `EXP(${u})`, logit: u => `(1 / (1 + EXP(-${u})))` }[space];
  const dxdu = { x: () => '1', log: x => x, logit: x => `${x} * (1 - ${x})` }[space];
  let u = d.bind([x0], x => to(x));
  for (let i = 0; i < STEPS; i++) {
    u = d.bind([solid(u)], u => d.bind([solid(from(u))], x => `(${u} - (${F(x)} - ${p}) / NULLIF(${f(x)} * ${dxdu(x)}, 0))`));
  }
  return from(u);
}
// The standard normal quantile (Wichura AS 241): a start for the others.
const z0 = (d, p) => normalInv(d, p);

// t with P(T <= t) = p of 0 < p < 1: from Cornish and Fisher's expansion about the normal's.
const tInv = (d, p, df) => d.bind([z0(d, p)], z => {
  const t0 = `(${z} + (POWER(${z}, 3) + ${z}) / (4 * ${df}) + (5 * POWER(${z}, 5) + 16 * POWER(${z}, 3) + 3 * ${z}) / (96 * POWER(${df}, 2))
    + (3 * POWER(${z}, 7) + 19 * POWER(${z}, 5) + 17 * POWER(${z}, 3) - 15 * ${z}) / (384 * POWER(${df}, 3)))`;
  return `CASE WHEN ${p} = 0.5 THEN 0e0 ELSE ${newton(d, t0, p, x => tCDF(d, x, df), x => tPDF(d, x, df))} END`;
});
// The chi-squared quantile of p: from Wilson and Hilferty's, in log x.
const chisqInv = (d, p, k) => d.bind([z0(d, p)], z => {
  const x0 = `(${k} * POWER(GREATEST(1 - 2 / (9 * ${k}) + ${z} * SQRT(2 / (9 * ${k})), 0.05), 3))`;
  const a = `(${k} / 2)`;
  return newton(d, x0, p, x => gammaP(d, a, `(${x} / 2)`), x => `0.5 * EXP((${a} - 1) * LOG(${x} / 2) - ${x} / 2 - ${lg(d, a)})`, 'log');
});
// The beta quantile of p on 0 to 1: Numerical Recipes' start (invbetai), in the logit of x.
const betaInv = (d, p, a, b) => d.bind([`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, `GREATEST(${a}, 1e-15)`, `GREATEST(${b}, 1e-15)`], (p, a, b) => {
  const big = d.bind([`SQRT(-2 * LOG(CASE WHEN ${p} < 0.5 THEN ${p} ELSE 1 - ${p} END))`], t =>
    d.bind([`CASE WHEN ${p} < 0.5 THEN -1 ELSE 1 END * ((2.30753 + ${t} * 0.27061) / (1 + ${t} * (0.99229 + ${t} * 0.04481)) - ${t})`], z =>
      d.bind([`(${z} * ${z} - 3) / 6`, `2 / (1 / GREATEST(2 * ${a} - 1, 1e-15) + 1 / GREATEST(2 * ${b} - 1, 1e-15))`], (al, h) =>
        `(${a} / (${a} + ${b} * EXP(2 * (${z} * SQRT(GREATEST(${al} + ${h}, 0)) / ${h} - (1 / GREATEST(2 * ${b} - 1, 1e-15) - 1 / GREATEST(2 * ${a} - 1, 1e-15)) * (${al} + 5e0 / 6 - 2 / (3 * ${h}))))))`)));
  const small = d.bind([`EXP(${a} * LOG(${a} / (${a} + ${b}))) / ${a}`, `EXP(${b} * LOG(${b} / (${a} + ${b}))) / ${b}`], (t, u) =>
    `CASE WHEN ${p} < ${t} / (${t} + ${u}) THEN POWER(GREATEST(${a} * (${t} + ${u}) * ${p}, 1e-300), 1 / ${a}) ELSE 1 - POWER(GREATEST(${b} * (${t} + ${u}) * (1 - ${p}), 1e-300), 1 / ${b}) END`);
  const x0 = `LEAST(GREATEST(CASE WHEN ${a} >= 1 AND ${b} >= 1 THEN ${big} ELSE ${small} END, 1e-300), 1 - 1e-16)`;
  const pdf = x => `EXP((${a} - 1) * LOG(${x}) + (${b} - 1) * LOG(1 - ${x}) + ${lg(d, `${a} + ${b}`)} - ${lg(d, a)} - ${lg(d, b)})`;
  return newton(d, x0, p, x => betaCDF(d, a, b, x), pdf, 'logit');
});

Object.assign(emitters, {
  t_inv: (d, [p, degrees]) => d.bind([`ROUND(${degrees}, 0)`], df => domain(`${df} >= 1 AND ${p} > 0 AND ${p} < 1`, tInv(d, p, `GREATEST(${df}, 1)`))),
  t_inv_2t: (d, [p, degrees]) => d.bind([`ROUND(${degrees}, 0)`], df => domain(`${df} >= 1 AND ${p} > 0 AND ${p} <= 1`,
    `CASE WHEN ${p} = 1 THEN 0e0 ELSE ${tInv(d, `(1 - ${p} / 2)`, `GREATEST(${df}, 1)`)} END`)),
  chisq_inv: (d, [p, degrees]) => d.bind([`ROUND(${degrees}, 0)`], k => domain(`${k} BETWEEN 1 AND 1e10 AND ${p} >= 0 AND ${p} < 1`,
    `CASE WHEN ${p} = 0 THEN 0e0 ELSE ${chisqInv(d, p, `GREATEST(${k}, 1)`)} END`)),
  chisq_inv_rt: (d, [p, degrees]) => d.bind([`ROUND(${degrees}, 0)`], k => domain(`${k} BETWEEN 1 AND 1e10 AND ${p} > 0 AND ${p} <= 1`,
    `CASE WHEN ${p} = 1 THEN 0e0 ELSE ${chisqInv(d, `(1 - ${p})`, `GREATEST(${k}, 1)`)} END`)),
  beta_inv: (d, [p, a, b, lo = '0e0', hi = '1e0']) => domain(`${p} > 0 AND ${p} <= 1 AND ${a} > 0 AND ${b} > 0 AND ${hi} > ${lo}`,
    `CASE WHEN ${p} = 1 THEN ${hi} ELSE ${lo} + (${hi} - ${lo}) * ${betaInv(d, p, a, b)} END`),
  confidence_t: (d, [alpha, sd, n]) => d.bind([`ROUND(${n}, 0)`], size => domain(`${alpha} > 0 AND ${alpha} < 1 AND ${sd} > 0 AND ${size} >= 2`,
    `(${tInv(d, `(1 - ${alpha} / 2)`, `(GREATEST(${size}, 2) - 1)`)} * ${sd} / SQRT(GREATEST(${size}, 2)))`)),
});

// The DAX functions written here (the others are not: Compiler.writes refuses them).
export const STATISTICAL = ['NORM.DIST', 'NORM.INV', 'NORM.S.DIST', 'NORM.S.INV', 'EXPON.DIST', 'POISSON.DIST', 'BETA.DIST',
  'CONFIDENCE.NORM', 'T.DIST', 'T.DIST.RT', 'T.DIST.2T', 'CHISQ.DIST', 'CHISQ.DIST.RT', 'T.INV', 'T.INV.2T', 'CHISQ.INV', 'CHISQ.INV.RT',
  'BETA.INV', 'CONFIDENCE.T'];

export function statisticalSQL(d, name, args) {
  const emit = Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) return null;
  return d.bind(args.map(fl), (...v) => emit(d, v));
}

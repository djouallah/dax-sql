// DAX's statistical distributions (dax_norm_dist, ...) for Polars SQL: no lgamma and no recursive
// CTE, so log-gamma uses Lanczos's 9-term approximation (accurate to ~1e-15), incomplete gamma and
// beta use direct power series via array_sum(array_transform(range(0, n), lambda k: ...)), and
// inverses use Newton steps bound via array_lower(array_transform([u], lambda u: ...)).
// Polars evaluates untaken CASE branches, so every branch's LN/SQRT/range input is clamped to its
// valid domain before evaluation.

const fl = x => `CAST(${x} AS DOUBLE PRECISION)`;
const NAN = "CAST('NaN' AS DOUBLE PRECISION)";
const bind1 = (name, val, body) => `array_lower(array_transform([${val}], lambda ${name}: ${body(name)}))`;
const bindObj = (name, fields, body) =>
  `array_lower(array_transform([{${Object.entries(fields).map(([k, v]) => `'${k}': ${v}`).join(', ')}}], lambda ${name}: ${body(name)}))`;

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
const HALF_LOG_2PI = 0.9189385332046727;

// log Γ(x) for x >= 0.5 (x clamped to >= 0.5 for untaken branches).
const lgPos = x => bind1('dax_lp', `GREATEST(${x}, 0.5e0)`, v =>
  `(${HALF_LOG_2PI} + (${v} - 0.5e0) * LN(${v} + 6.5e0) - (${v} + 6.5e0) + LN(${LANCZOS[0]}${LANCZOS.slice(1).map((c, i) => ` + ${c} / (${v} + ${i})`).join('')}))`);

// log Γ(x) for x > 0 (reflection formula for x < 0.5).
const lgamma = x => bind1('dax_lg', x, v =>
  `CASE WHEN ${v} >= 0.5e0 THEN ${lgPos(v)} ELSE LN(PI() / SIN(PI() * LEAST(GREATEST(${v}, 1e-15), 0.499999999999999))) - ${lgPos(`(1e0 - LEAST(GREATEST(${v}, 1e-15), 0.499999999999999))`)} END`);

// Regularized lower incomplete gamma P(a, x) = e^-x x^a sum_{k=0}^n x^k / Γ(a + k + 1).
function gammaP(a, x) {
  return bindObj('dax_gp', { a, x }, g => {
    const A = `GREATEST(${g}.a, 1e-15)`, X = `CASE WHEN ${g}.x > 0e0 THEN ${g}.x ELSE 1e0 END`;
    const n = `CAST(GREATEST(LEAST(CEIL(${X} + 10e0 * SQRT(${X}) + 50e0), 200000e0), 1e0) AS BIGINT)`;
    const s = `array_sum(array_transform(range(CAST(0 AS BIGINT), ${n}), lambda dax_k: EXP(${A} * LN(${X}) - ${X} + CAST(dax_k AS DOUBLE PRECISION) * LN(${X}) - ${lgPos(`(${A} + CAST(dax_k AS DOUBLE PRECISION) + 1e0)`)})))`;
    return `CASE WHEN ${g}.x <= 0e0 THEN 0e0 WHEN ${g}.x > ${A} + 40e0 * SQRT(${A}) + 100e0 THEN 1e0 ELSE LEAST(${s}, 1e0) END`;
  });
}

// Regularized incomplete beta I_x(a, b) via power series on the rapidly converging side.
function betaCDF(a, b, x) {
  return bindObj('dax_bc', { a, b, x }, g => {
    const a0 = `GREATEST(${g}.a, 1e-15)`, b0 = `GREATEST(${g}.b, 1e-15)`;
    const flip = `(${g}.x > (${a0} + 1e0) / (${a0} + ${b0} + 2e0))`;
    return bindObj('dax_bs', {
      a: `CASE WHEN ${flip} THEN ${b0} ELSE ${a0} END`,
      b: `CASE WHEN ${flip} THEN ${a0} ELSE ${b0} END`,
      x: `CASE WHEN ${g}.x <= 0e0 OR ${g}.x >= 1e0 THEN 0.5e0 WHEN ${flip} THEN 1e0 - ${g}.x ELSE ${g}.x END`,
    }, s => {
      const A = `${s}.a`, B = `${s}.b`, X = `${s}.x`;
      const n = `CAST(GREATEST(LEAST(CEIL(45e0 / (-LN(${X})) + 3e0 * (${A} + ${B}) + 50e0), 500000e0), 1e0) AS BIGINT)`;
      const lgB = lgamma(B);
      const sum = `array_sum(array_transform(range(CAST(0 AS BIGINT), ${n}), lambda dax_k: EXP(${A} * LN(${X}) + ${B} * LN(1e0 - ${X}) + CAST(dax_k AS DOUBLE PRECISION) * LN(${X}) + ${lgamma(`(${A} + ${B} + CAST(dax_k AS DOUBLE PRECISION))`)} - ${lgPos(`(${A} + CAST(dax_k AS DOUBLE PRECISION) + 1e0)`)} - ${lgB})))`;
      return bind1('dax_bv', sum, v => `CASE WHEN ${g}.x <= 0e0 THEN 0e0 WHEN ${g}.x >= 1e0 THEN 1e0 WHEN ${flip} THEN 1e0 - LEAST(${v}, 1e0) ELSE LEAST(${v}, 1e0) END`);
    });
  });
}

// Standard normal CDF & PDF.
const phi = z => bind1('dax_z', z, v =>
  `CASE WHEN ${v} >= 9e0 THEN 1e0 WHEN ${v} <= -39e0 THEN 0e0 ELSE (0.5e0 + SIGN(${v}) * 0.5e0 * ${gammaP('0.5e0', `(${v} * ${v} / 2e0)`)}) END`);
const pdfNormal = z => `(EXP(-0.5e0 * (${z}) * (${z})) / SQRT(2e0 * PI()))`;

// Acklam's inverse normal CDF (relative error ~1.15e-9) + 2 Newton steps to machine precision.
const A = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
const B = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
const C = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
const D = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
const horner = (cs, x) => cs.slice(1).reduce((acc, c) => `(${acc} * ${x} + ${c})`, String(cs[0]));

function acklam(p) {
  return bind1('dax_ap', `LEAST(GREATEST(${p}, 1e-300), 1e0 - 1e-16)`, v =>
    bindObj('dax_aq', { q: `SQRT(-2e0 * LN(CASE WHEN ${v} < 0.5e0 THEN ${v} ELSE 1e0 - ${v} END))`, c: `(${v} - 0.5e0)` }, s =>
      bind1('dax_ar', `(${s}.c * ${s}.c)`, r => {
        const tail = `${horner(C, `${s}.q`)} / (${horner(D, `${s}.q`)} * ${s}.q + 1e0)`;
        return `CASE WHEN ${v} < 0.02425e0 THEN ${tail} WHEN ${v} > 0.97575e0 THEN -(${tail})
          ELSE ${horner(A, r)} * ${s}.c / (${horner(B, r)} * ${r} + 1e0) END`;
      })));
}

function normalInv(p) {
  const step = x => bind1('dax_nx', x, v => `(${v} - (${phi(v)} - ${p}) / NULLIF(${pdfNormal(v)}, 0e0))`);
  return bind1('dax_np', `LEAST(GREATEST(${p}, 1e-300), 1e0 - 1e-16)`, v =>
    `CASE WHEN ${v} = 0.5e0 THEN 0e0 ELSE ${step(step(acklam(v)))} END`);
}

// Half-away-from-zero integer rounding safe for any double.
const round0 = x => `(SIGN(${x}) * FLOOR(ABS(${x}) + 0.5e0))`;
const domain = (test, expr) => `CASE WHEN ${test} THEN ${expr} ELSE ${NAN} END`;

const STEPS = 4;
function newton(x0, p, F, f, space = 'x') {
  const to = { x: x => x, log: x => `LN(GREATEST(${x}, 1e-300))`, logit: x => `LN(LEAST(GREATEST(${x}, 1e-300), 1e0 - 1e-16) / (1e0 - LEAST(GREATEST(${x}, 1e-300), 1e0 - 1e-16)))` }[space];
  const from = { x: u => u, log: u => `EXP(LEAST(GREATEST(${u}, -700e0), 700e0))`, logit: u => `(1e0 / (1e0 + EXP(-LEAST(GREATEST(${u}, -700e0), 700e0))))` }[space];
  const dxdu = { x: () => '1e0', log: x => x, logit: x => `(${x} * (1e0 - ${x}))` }[space];
  let u = bind1('dax_u0', x0, to);
  for (let i = 0; i < STEPS; i++) {
    u = bind1(`dax_u${i + 1}`, u, cur => bind1(`dax_x${i + 1}`, from(cur), x => `(${cur} - (${F(x)} - ${p}) / NULLIF(${f(x)} * ${dxdu(x)}, 0e0))`));
  }
  return from(u);
}

const tTails = (x, df) => betaCDF(`(${df} / 2e0)`, '0.5e0', `(${df} / (${df} + (${x}) * (${x})))`);
const tCDF = (x, df, rt = false) => bind1('dax_tc', `(0.5e0 * ${tTails(x, df)})`, v => `CASE WHEN ${x} ${rt ? '>=' : '<'} 0e0 THEN ${v} ELSE 1e0 - ${v} END`);
const tPDF = (x, df) => `EXP(${lgamma(`((${df} + 1e0) / 2e0)`)} - ${lgamma(`(${df} / 2e0)`)} - 0.5e0 * LN(${df} * PI()) - ((${df} + 1e0) / 2e0) * LN(1e0 + (${x}) * (${x}) / ${df}))`;

const tInv = (p, df) => bind1('dax_tz', acklam(p), z => {
  const t0 = `(${z} + (POWER(${z}, 3e0) + ${z}) / (4e0 * ${df}) + (5e0 * POWER(${z}, 5e0) + 16e0 * POWER(${z}, 3e0) + 3e0 * ${z}) / (96e0 * POWER(${df}, 2e0))
    + (3e0 * POWER(${z}, 7e0) + 19e0 * POWER(${z}, 5e0) + 17e0 * POWER(${z}, 3e0) - 15e0 * ${z}) / (384e0 * POWER(${df}, 3e0)))`;
  return `CASE WHEN ${p} = 0.5e0 THEN 0e0 ELSE ${newton(t0, p, x => tCDF(x, df), x => tPDF(x, df))} END`;
});

const chisqInv = (p, k) => bind1('dax_cz', acklam(p), z => {
  const x0 = `(${k} * POWER(GREATEST(1e0 - 2e0 / (9e0 * ${k}) + ${z} * SQRT(2e0 / (9e0 * ${k})), 0.05e0), 3e0))`;
  const a = `(${k} / 2e0)`;
  return newton(x0, p, x => gammaP(a, `(${x} / 2e0)`), x => `(0.5e0 * EXP((${a} - 1e0) * LN(GREATEST(${x} / 2e0, 1e-300)) - ${x} / 2e0 - ${lgamma(a)}))`, 'log');
});

const betaInv = (p, a, b) => {
  const cp = `LEAST(GREATEST(${p}, 1e-300), 1e0 - 1e-16)`;
  const sa = `GREATEST(${a}, 1e-15)`, sb = `GREATEST(${b}, 1e-15)`;
  const big = bind1('dax_bt', `SQRT(-2e0 * LN(CASE WHEN ${cp} < 0.5e0 THEN ${cp} ELSE 1e0 - ${cp} END))`, t =>
    bind1('dax_bz', `(CASE WHEN ${cp} < 0.5e0 THEN -1e0 ELSE 1e0 END * ((2.30753e0 + ${t} * 0.27061e0) / (1e0 + ${t} * (0.99229e0 + ${t} * 0.04481e0)) - ${t}))`, z =>
      bindObj('dax_bh', { al: `((${z} * ${z} - 3e0) / 6e0)`, h: `(2e0 / (1e0 / GREATEST(2e0 * ${sa} - 1e0, 1e-15) + 1e0 / GREATEST(2e0 * ${sb} - 1e0, 1e-15)))` }, r =>
        `(${sa} / (${sa} + ${sb} * EXP(2e0 * (${z} * SQRT(GREATEST(${r}.al + ${r}.h, 0e0)) / ${r}.h - (1e0 / GREATEST(2e0 * ${sb} - 1e0, 1e-15) - 1e0 / GREATEST(2e0 * ${sa} - 1e0, 1e-15)) * (${r}.al + 5e0 / 6e0 - 2e0 / (3e0 * ${r}.h))))))`)));
  const small = bindObj('dax_bm', { t: `(EXP(${sa} * LN(${sa} / (${sa} + ${sb}))) / ${sa})`, u: `(EXP(${sb} * LN(${sb} / (${sa} + ${sb}))) / ${sb})` }, m =>
    `CASE WHEN ${cp} < ${m}.t / (${m}.t + ${m}.u) THEN POWER(GREATEST(${sa} * (${m}.t + ${m}.u) * ${cp}, 1e-300), 1e0 / ${sa}) ELSE 1e0 - POWER(GREATEST(${sb} * (${m}.t + ${m}.u) * (1e0 - ${cp}), 1e-300), 1e0 / ${sb}) END`);
  const x0 = `LEAST(GREATEST(CASE WHEN ${sa} >= 1e0 AND ${sb} >= 1e0 THEN ${big} ELSE ${small} END, 1e-300), 1e0 - 1e-16)`;
  const pdf = x => `EXP((${sa} - 1e0) * LN(GREATEST(${x}, 1e-300)) + (${sb} - 1e0) * LN(GREATEST(1e0 - ${x}, 1e-300)) + ${lgamma(`(${sa} + ${sb})`)} - ${lgamma(sa)} - ${lgamma(sb)})`;
  return newton(x0, cp, x => betaCDF(sa, sb, x), pdf, 'logit');
};

const emitters = {
  norm_dist: ([x, m, s, cum]) => domain(`${s} > 0e0`, bind1('dax_ndz', `((${x} - ${m}) / NULLIF(${s}, 0e0))`, z =>
    `CASE WHEN ${cum} <> 0e0 THEN ${phi(z)} ELSE ${pdfNormal(z)} / ${s} END`)),
  norm_inv: ([p, m, s]) => domain(`${p} > 0e0 AND ${p} < 1e0 AND ${s} > 0e0`, `(${m} + ${s} * ${normalInv(p)})`),
  expon_dist: ([x, rate, cum]) => domain(`${x} >= 0e0 AND ${rate} > 0e0`, `CASE WHEN ${cum} <> 0e0 THEN 1e0 - EXP(-${rate} * ${x}) ELSE ${rate} * EXP(-${rate} * ${x}) END`),
  poisson_dist: ([x, mean, cum]) => domain(`${x} >= 0e0 AND ${mean} >= 0e0`, bind1('dax_pk', `GREATEST(${round0(x)}, 0e0)`, k =>
    `CASE WHEN ${mean} = 0e0 THEN CASE WHEN ${cum} <> 0e0 OR ${k} = 0e0 THEN 1e0 ELSE 0e0 END
      WHEN ${cum} <> 0e0 THEN 1e0 - ${gammaP(`(${k} + 1e0)`, mean)}
      ELSE EXP(${k} * LN(GREATEST(${mean}, 1e-300)) - ${mean} - ${lgPos(`(${k} + 1e0)`)}) END`)),
  beta_dist: ([v, a, b, cum, lo = '0e0', hi = '1e0']) => domain(`${a} > 0e0 AND ${b} > 0e0 AND ${hi} > ${lo} AND ${v} BETWEEN ${lo} AND ${hi}`,
    bind1('dax_bdx', `((${v} - ${lo}) / NULLIF(${hi} - ${lo}, 0e0))`, x => `CASE WHEN ${cum} <> 0e0 THEN ${betaCDF(a, b, x)}
      WHEN ${x} = 0e0 THEN CASE WHEN ${a} = 1e0 THEN ${b} / (${hi} - ${lo}) WHEN ${a} > 1e0 THEN 0e0 ELSE CAST('Infinity' AS DOUBLE PRECISION) END
      WHEN ${x} = 1e0 THEN CASE WHEN ${b} = 1e0 THEN ${a} / (${hi} - ${lo}) WHEN ${b} > 1e0 THEN 0e0 ELSE CAST('Infinity' AS DOUBLE PRECISION) END
      ELSE EXP((${a} - 1e0) * LN(GREATEST(${x}, 1e-300)) + (${b} - 1e0) * LN(GREATEST(1e0 - ${x}, 1e-300)) + ${lgamma(`(${a} + ${b})`)} - ${lgamma(a)} - ${lgamma(b)}) / (${hi} - ${lo}) END`)),
  confidence_norm: ([alpha, sd, n]) => domain(`${alpha} > 0e0 AND ${alpha} < 1e0 AND ${sd} > 0e0 AND ${round0(n)} >= 1e0`,
    `(${normalInv(`(1e0 - ${alpha} / 2e0)`)} * ${sd} / SQRT(GREATEST(${round0(n)}, 1e0)))`),
  t_inv: ([p, degrees]) => bind1('dax_tdf', `GREATEST(${round0(degrees)}, 1e0)`, df =>
    domain(`${round0(degrees)} >= 1e0 AND ${p} > 0e0 AND ${p} < 1e0`, tInv(p, df))),
  t_inv_2t: ([p, degrees]) => bind1('dax_tdf', `GREATEST(${round0(degrees)}, 1e0)`, df =>
    domain(`${round0(degrees)} >= 1e0 AND ${p} > 0e0 AND ${p} <= 1e0`, `CASE WHEN ${p} = 1e0 THEN 0e0 ELSE ${tInv(`(1e0 - ${p} / 2e0)`, df)} END`)),
  chisq_inv: ([p, degrees]) => bind1('dax_ck', `GREATEST(${round0(degrees)}, 1e0)`, k =>
    domain(`${round0(degrees)} BETWEEN 1e0 AND 1e10 AND ${p} >= 0e0 AND ${p} < 1e0`, `CASE WHEN ${p} = 0e0 THEN 0e0 ELSE ${chisqInv(p, k)} END`)),
  chisq_inv_rt: ([p, degrees]) => bind1('dax_ck', `GREATEST(${round0(degrees)}, 1e0)`, k =>
    domain(`${round0(degrees)} BETWEEN 1e0 AND 1e10 AND ${p} > 0e0 AND ${p} <= 1e0`, `CASE WHEN ${p} = 1e0 THEN 0e0 ELSE ${chisqInv(`(1e0 - ${p})`, k)} END`)),
  beta_inv: ([p, a, b, lo = '0e0', hi = '1e0']) => domain(`${p} > 0e0 AND ${p} <= 1e0 AND ${a} > 0e0 AND ${b} > 0e0 AND ${hi} > ${lo}`,
    `CASE WHEN ${p} = 1e0 THEN ${hi} ELSE ${lo} + (${hi} - ${lo}) * ${betaInv(p, a, b)} END`),
  confidence_t: ([alpha, sd, n]) => bind1('dax_cn', `GREATEST(${round0(n)}, 2e0)`, size =>
    domain(`${alpha} > 0e0 AND ${alpha} < 1e0 AND ${sd} > 0e0 AND ${round0(n)} >= 2e0`,
      `(${tInv(`(1e0 - ${alpha} / 2e0)`, `(${size} - 1e0)`)} * ${sd} / SQRT(${size}))`)),
};
emitters.norm_s_dist = ([x, cum]) => emitters.norm_dist([x, '0e0', '1e0', cum]);
emitters.norm_s_inv = ([p]) => emitters.norm_inv([p, '0e0', '1e0']);

for (const name of ['t_dist', 't_dist_rt', 't_dist_2t']) {
  emitters[name] = ([x, degrees, cum]) => bind1('dax_tdf', `GREATEST(${round0(degrees)}, 1e0)`, df => {
    if (name === 't_dist_2t') return domain(`${round0(degrees)} >= 1e0 AND ${x} >= 0e0`, tTails(x, df));
    const rt = name === 't_dist_rt';
    return domain(`${round0(degrees)} >= 1e0`, rt ? tCDF(x, df, true) : `CASE WHEN ${cum} <> 0e0 THEN ${tCDF(x, df)} ELSE ${tPDF(x, df)} END`);
  });
}

for (const name of ['chisq_dist', 'chisq_dist_rt']) {
  emitters[name] = ([x, degrees, cum]) => bind1('dax_cdf', `GREATEST(${round0(degrees)}, 1e0)`, df => bind1('dax_ca', `(${df} / 2e0)`, a => {
    const lower = gammaP(a, `(${x} / 2e0)`);
    const pdf = `CASE WHEN ${x} = 0e0 THEN CASE WHEN ${df} = 2e0 THEN 0.5e0 WHEN ${df} > 2e0 THEN 0e0 ELSE CAST('Infinity' AS DOUBLE PRECISION) END
      ELSE 0.5e0 * EXP((${a} - 1e0) * LN(GREATEST(${x} / 2e0, 1e-300)) - ${x} / 2e0 - ${lgamma(a)}) END`;
    return domain(`${round0(degrees)} BETWEEN 1e0 AND 1e10 AND ${x} >= 0e0`, name === 'chisq_dist_rt' ? `(1e0 - ${lower})` : `CASE WHEN ${cum} <> 0e0 THEN ${lower} ELSE ${pdf} END`);
  }));
}

export const POLARS_STATISTICAL = ['NORM.DIST', 'NORM.INV', 'NORM.S.DIST', 'NORM.S.INV', 'EXPON.DIST', 'POISSON.DIST', 'BETA.DIST',
  'CONFIDENCE.NORM', 'T.DIST', 'T.DIST.RT', 'T.DIST.2T', 'CHISQ.DIST', 'CHISQ.DIST.RT', 'T.INV', 'T.INV.2T', 'CHISQ.INV', 'CHISQ.INV.RT',
  'BETA.INV', 'CONFIDENCE.T'];

export function polarsStatisticalSQL(name, args) {
  const emit = Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) return null;
  const fields = Object.fromEntries(args.map((a, i) => [`a${i}`, fl(a)]));
  return bindObj('dax_st', fields, r => emit(args.map((_, i) => `${r}.a${i}`)));
}

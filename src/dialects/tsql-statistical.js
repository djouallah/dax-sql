// DAX's distributions (dax_norm_dist, ...) as T-SQL writes them: Lanczos's 9-term log-gamma
// (to 1e-15), closed-form power series over GENERATE_SERIES for incomplete gamma and beta,
// Wichura's AS 241 rational approximation for normal quantiles (to 1.1e-16 with no series), and
// 4 Newton steps in a flat CROSS APPLY + OPENJSON pipeline (as tsql-financial.js's solve) so
// Fabric neither expands projections exponentially across steps nor decorrelates deep nested
// scalar subqueries on column inputs.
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
    this.inputs = args.map((a, i) => `${fl(a)} AS st_a${i}`);
    this.stages = [];
    this.layer = null;
    this.layerNames = [];
    this.n = 0;
  }
  let(expr, p = 'v') {
    const name = `st_${p}${++this.n}`;
    if (!this.layer || this.layerNames.some(c => expr.includes(c))) {
      this.layer = [];
      this.layerNames = [];
      this.stages.push(this.layer);
    }
    this.layer.push(`${expr} AS ${name}`);
    this.layerNames.push(name);
    return name;
  }
  // Barrier stage via OPENJSON (as tsql-financial.js's once): prevents Fabric from inlining
  // iterative Newton expressions across stages.
  once(exprs, p = 'o') {
    const names = exprs.map(() => `st_${p}${++this.n}`);
    const json = `CONCAT('[[', ${exprs.map(e => `COALESCE(CONVERT(VARCHAR(40), ${fl(e)}, 3), 'null')`).join(", ',', ")}, ']]')`;
    const cols = names.map((nm, i) => `${nm} FLOAT '$[${i}]'`).join(', ');
    this.stages.push([`* FROM OPENJSON(${json}) WITH (${cols})`]);
    this.layer = null;
    this.layerNames = [];
    return names;
  }
  series(countExpr, term, p = 's') {
    const cnt = this.let(`COALESCE(CAST(GREATEST(${countExpr}, 0) AS BIGINT), CAST(0 AS BIGINT))`, 'cnt');
    const k = 'CAST(value AS FLOAT)';
    return this.let(`(SELECT COALESCE(SUM(dax_t), 0) FROM (SELECT ${term.replaceAll('@n', k)} AS dax_t FROM GENERATE_SERIES(CAST(0 AS BIGINT), ${cnt})) AS dax_s)`, p);
  }
  finish(body) {
    let from = `(SELECT ${this.inputs.join(', ')}) AS st_in`;
    for (const [i, s] of this.stages.entries()) from += ` CROSS APPLY (SELECT ${s.join(', ')}) AS st_s${i}`;
    return `(SELECT ${body} FROM ${from})`;
  }
}

const lg = (b, v) => { const x = b.let(v, 'lgx'); return b.let(lgamma(x), 'lg'); };

// P(a, x), the regularized lower incomplete gamma: e^-x x^a sum x^n / Γ(a + n + 1).
function gammaP(b, a, x) {
  const ga = b.let(`GREATEST(${a}, 1e-15)`, 'ga');
  const gx = b.let(`CASE WHEN (${x}) > 0 THEN (${x}) ELSE 1e0 END`, 'gx');
  const lnx = b.let(`LOG(${gx})`, 'lnx');
  const s = b.series(
    `CASE WHEN (${x}) <= 0 THEN 0 ELSE CEILING(LEAST(${gx} + 10 * SQRT(${gx}) + 50, 200000)) END`,
    `EXP((${ga} + @n) * ${lnx} - ${gx} - ${lgPos(`(${ga} + @n + 1)`)})`,
    'gp',
  );
  return b.let(`CASE WHEN (${x}) <= 0 THEN 0e0 ELSE LEAST(${s}, 1e0) END`, 'gpc');
}

// I_x(a, b) of 0 < x < 1, the regularized incomplete beta on the rapidly converging side of the mean.
function betaCDF(b, a, bb, x) {
  const ba = b.let(`GREATEST(${a}, 1e-15)`, 'ba');
  const bb0 = b.let(`GREATEST(${bb}, 1e-15)`, 'bb');
  const flip = b.let(`CASE WHEN (${x}) > (${ba} + 1) / (${ba} + ${bb0} + 2) THEN 1 ELSE 0 END`, 'bf');
  const A = b.let(`CASE WHEN ${flip} = 1 THEN ${bb0} ELSE ${ba} END`, 'bA');
  const B = b.let(`CASE WHEN ${flip} = 1 THEN ${ba} ELSE ${bb0} END`, 'bB');
  const X = b.let(`CASE WHEN (${x}) <= 0 OR (${x}) >= 1 THEN 0.5e0 WHEN ${flip} = 1 THEN 1 - (${x}) ELSE (${x}) END`, 'bX');
  const ab = b.let(`(${A} + ${B})`, 'bab');
  const lnx = b.let(`LOG(${X})`, 'blx');
  const base = b.let(`(${A} * ${lnx} + ${B} * LOG(1 - ${X}) - ${lg(b, B)})`, 'bbs');
  const s = b.series(
    `CASE WHEN (${x}) <= 0 OR (${x}) >= 1 THEN 0 ELSE CEILING(LEAST(45 / -${lnx} + 3 * ${ab} + 50, 500000)) END`,
    `EXP(${base} + @n * ${lnx} + ${lgamma(`(${ab} + @n)`)} - ${lgPos(`(${A} + @n + 1)`)})`,
    'bs',
  );
  return b.let(`CASE WHEN (${x}) <= 0 THEN 0e0 WHEN (${x}) >= 1 THEN 1e0 WHEN ${flip} = 1 THEN 1 - LEAST(${s}, 1e0) ELSE LEAST(${s}, 1e0) END`, 'bc');
}

const phi = (b, z) => {
  const vz = b.let(z, 'pz');
  const gp = gammaP(b, '0.5e0', `(${vz} * ${vz} / 2)`);
  return b.let(`(0.5 + SIGN(${vz}) * 0.5 * ${gp})`, 'phi');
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
  const vp = b.let(`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, 'np');
  const q = b.let(`(${vp} - 0.5)`, 'nq');
  const r = b.let(`SQRT(-LOG(CASE WHEN ${vp} < 0.5 THEN ${vp} ELSE 1 - ${vp} END))`, 'nr');
  const r0 = b.let(`GREATEST(0.180625 - ${q} * ${q}, 0)`, 'nr0');
  const r1 = b.let(`GREATEST(${r} - 1.6, 0)`, 'nr1');
  const r2 = b.let(`GREATEST(${r} - 5.0, 0)`, 'nr2');
  const sgn = b.let(`CASE WHEN ${q} < 0 THEN -1e0 ELSE 1e0 END`, 'nsg');
  return b.let(`CASE WHEN ${vp} = 0.5 THEN 0e0
    WHEN ABS(${q}) <= 0.425 THEN ${q} * ${polyAsc(WA, r0)} / ${polyAsc(WB, r0)}
    WHEN ${r} <= 5.0 THEN ${sgn} * ${polyAsc(WC, r1)} / ${polyAsc(WD, r1)}
    ELSE ${sgn} * ${polyAsc(WE, r2)} / ${polyAsc(WF, r2)} END`, 'ni');
}

const domain = (test, expr) => `CASE WHEN ${test} THEN ${expr} ELSE ${NAN} END`;

const emitters = {
  norm_dist: (b, [x, m, s, cum]) => {
    const z = b.let(`(${x} - ${m}) / NULLIF(${s}, 0)`, 'ndz');
    const c = phi(b, z);
    return domain(`${s} > 0`, `CASE WHEN ${cum} <> 0 THEN ${c} ELSE ${pdfNormal(z)} / ${s} END`);
  },
  norm_inv: (b, [p, m, s]) => {
    const z = normalInv(b, p);
    return domain(`${p} > 0 AND ${p} < 1 AND ${s} > 0`, `(${m} + ${s} * ${z})`);
  },
  expon_dist: (_b, [x, rate, cum]) => domain(`${x} >= 0 AND ${rate} > 0`, `CASE WHEN ${cum} <> 0 THEN 1 - EXP(-${rate} * ${x}) ELSE ${rate} * EXP(-${rate} * ${x}) END`),
  poisson_dist: (b, [x, mean, cum]) => {
    const k = b.let(`ROUND(${x}, 0)`, 'pk');
    const gp = gammaP(b, `(${k} + 1)`, mean);
    const lgk = lg(b, `GREATEST(${k} + 1, 1)`);
    return domain(`${x} >= 0 AND ${mean} >= 0`, `CASE WHEN ${mean} = 0 THEN CASE WHEN ${cum} <> 0 OR ${k} = 0 THEN 1e0 ELSE 0e0 END
      WHEN ${cum} <> 0 THEN 1 - ${gp} ELSE EXP(${k} * LOG(GREATEST(${mean}, 1e-300)) - ${mean} - ${lgk}) END`);
  },
  beta_dist: (b, [v, a, bb, cum, lo = '0e0', hi = '1e0']) => {
    const span = b.let(`NULLIF(${hi} - ${lo}, 0)`, 'bsp');
    const x = b.let(`(${v} - ${lo}) / ${span}`, 'bx');
    const c = betaCDF(b, a, bb, x);
    const lgC = b.let(`(${lg(b, `GREATEST(${a}, 1e-15) + GREATEST(${bb}, 1e-15)`)} - ${lg(b, `GREATEST(${a}, 1e-15)`)} - ${lg(b, `GREATEST(${bb}, 1e-15)`)})`, 'blgc');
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

const tTails = (b, x, df) => betaCDF(b, `(${df} / 2)`, '0.5e0', `(${df} / (${df} + ${x} * ${x}))`);
const tCDF = (b, x, df, rt = false) => {
  const v = b.let(`(0.5 * ${tTails(b, x, df)})`, 'tc');
  return b.let(`CASE WHEN ${x} ${rt ? '>=' : '<'} 0 THEN ${v} ELSE 1 - ${v} END`, 'tcf');
};
const tPDFMaker = (b, df) => {
  const lg1 = lg(b, `(${df} + 1) / 2`), lg2 = lg(b, `${df} / 2`);
  return x => `EXP(${lg1} - ${lg2} - 0.5 * LOG(${df} * PI()) - ((${df} + 1) / 2) * LOG(1 + ${x} * ${x} / ${df}))`;
};
for (const name of ['t_dist', 't_dist_rt', 't_dist_2t']) {
  emitters[name] = (b, [x, degrees, cum]) => {
    const df = b.let(`ROUND(${degrees}, 0)`, 'tdf');
    const sdf = b.let(`GREATEST(${df}, 1)`, 'tsdf');
    if (name === 't_dist_2t') return domain(`${df} >= 1 AND ${x} >= 0`, tTails(b, x, sdf));
    const rt = name === 't_dist_rt', cdf = tCDF(b, x, sdf, rt), pdf = tPDFMaker(b, sdf)(x);
    return domain(`${df} >= 1`, rt ? cdf : `CASE WHEN ${cum} <> 0 THEN ${cdf} ELSE ${pdf} END`);
  };
}
for (const name of ['chisq_dist', 'chisq_dist_rt']) {
  emitters[name] = (b, [x, degrees, cum]) => {
    const df = b.let(`ROUND(${degrees}, 0)`, 'cdf');
    const a = b.let(`GREATEST(${df}, 1) / 2`, 'ca');
    const lower = gammaP(b, a, `(${x} / 2)`);
    const lga = lg(b, a);
    const pdf = `CASE WHEN ${x} = 0 THEN CASE WHEN ${df} = 2 THEN 0.5e0 WHEN ${df} > 2 THEN 0e0 ELSE ${NAN} END
      ELSE 0.5 * EXP((${a} - 1) * LOG(GREATEST(${x} / 2, 1e-300)) - ${x} / 2 - ${lga}) END`;
    return domain(`${df} BETWEEN 1 AND 1e10 AND ${x} >= 0`, name === 'chisq_dist_rt' ? `(1 - ${lower})` : `CASE WHEN ${cum} <> 0 THEN ${lower} ELSE ${pdf} END`);
  };
}

// --- inverses: 4 Newton steps in a flat CROSS APPLY + OPENJSON chain -----------------------

const STEPS = 4;
function newton(b, x0, p, F, f, space = 'x') {
  const to = { x: x => x, log: x => `LOG(GREATEST(${x}, 1e-300))`, logit: x => `LOG(LEAST(GREATEST(${x}, 1e-300), 1 - 1e-16) / (1 - LEAST(GREATEST(${x}, 1e-300), 1 - 1e-16)))` }[space];
  const from = { x: u => u, log: u => `EXP(LEAST(GREATEST(${u}, -700), 700))`, logit: u => `(1 / (1 + EXP(-LEAST(GREATEST(${u}, -700), 36))))` }[space];
  const dxdu = { x: () => '1e0', log: x => x, logit: x => `(${x} * (1 - ${x}))` }[space];
  const u0 = b.let(to(x0), 'u0');
  let [u, x] = b.once([u0, from(u0)], 'nw');
  for (let i = 0; i < STEPS; i++) {
    const fx = F(x);
    const unext = b.let(`(${u} - COALESCE((${fx} - ${p}) / NULLIF(${f(x)} * ${dxdu(x)}, 0), 0))`, 'nu');
    [u, x] = b.once([unext, from(unext)], 'nw');
  }
  return x;
}

function tInv(b, p, df) {
  const vp = b.let(`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, 'tp');
  const z = normalInv(b, vp);
  const t0 = b.let(`(${z} + (POWER(${z}, 3) + ${z}) / (4 * ${df}) + (5 * POWER(${z}, 5) + 16 * POWER(${z}, 3) + 3 * ${z}) / (96 * POWER(${df}, 2))
    + (3 * POWER(${z}, 7) + 19 * POWER(${z}, 5) + 17 * POWER(${z}, 3) - 15 * ${z}) / (384 * POWER(${df}, 3)))`, 't0');
  const pdf = tPDFMaker(b, df);
  const res = newton(b, t0, vp, x => tCDF(b, x, df), pdf);
  return `CASE WHEN ${p} = 0.5 THEN 0e0 ELSE ${res} END`;
}

function chisqInv(b, p, k) {
  const vp = b.let(`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, 'cp');
  const z = normalInv(b, vp);
  const x0 = b.let(`(${k} * POWER(GREATEST(1 - 2 / (9 * ${k}) + ${z} * SQRT(2 / (9 * ${k})), 0.05), 3))`, 'cx0');
  const a = b.let(`(${k} / 2)`, 'ca');
  const lga = lg(b, a);
  return newton(b, x0, vp, x => gammaP(b, a, `(${x} / 2)`), x => `(0.5 * EXP((${a} - 1) * LOG(GREATEST(${x} / 2, 1e-300)) - ${x} / 2 - ${lga}))`, 'log');
}

function betaInv(b, p, a, bb) {
  const vp = b.let(`LEAST(GREATEST(${p}, 1e-300), 1 - 1e-16)`, 'bp');
  const sa = b.let(`GREATEST(${a}, 1e-15)`, 'bsa');
  const sb = b.let(`GREATEST(${bb}, 1e-15)`, 'bsb');
  const t = b.let(`SQRT(-2 * LOG(CASE WHEN ${vp} < 0.5 THEN ${vp} ELSE 1 - ${vp} END))`, 'bt');
  const z = b.let(`(CASE WHEN ${vp} < 0.5 THEN -1e0 ELSE 1e0 END * ((2.30753 + ${t} * 0.27061) / (1 + ${t} * (0.99229 + ${t} * 0.04481)) - ${t}))`, 'bz');
  const al = b.let(`((${z} * ${z} - 3) / 6)`, 'bal');
  const h = b.let(`(2 / (1 / GREATEST(2 * ${sa} - 1, 1e-15) + 1 / GREATEST(2 * ${sb} - 1, 1e-15)))`, 'bh');
  const big = `(${sa} / (${sa} + ${sb} * EXP(2 * (${z} * SQRT(GREATEST(${al} + ${h}, 0)) / ${h} - (1 / GREATEST(2 * ${sb} - 1, 1e-15) - 1 / GREATEST(2 * ${sa} - 1, 1e-15)) * (${al} + 5e0 / 6 - 2 / (3 * ${h}))))))`;
  const mt = b.let(`(EXP(${sa} * LOG(${sa} / (${sa} + ${sb}))) / ${sa})`, 'bmt');
  const mu = b.let(`(EXP(${sb} * LOG(${sb} / (${sa} + ${sb}))) / ${sb})`, 'bmu');
  const small = `CASE WHEN ${vp} < ${mt} / (${mt} + ${mu}) THEN POWER(GREATEST(${sa} * (${mt} + ${mu}) * ${vp}, 1e-300), 1 / ${sa}) ELSE 1 - POWER(GREATEST(${sb} * (${mt} + ${mu}) * (1 - ${vp}), 1e-300), 1 / ${sb}) END`;
  const x0 = b.let(`LEAST(GREATEST(CASE WHEN ${sa} >= 1 AND ${sb} >= 1 THEN ${big} ELSE ${small} END, 1e-300), 1 - 1e-16)`, 'bx0');
  const lgC = b.let(`(${lg(b, `${sa} + ${sb}`)} - ${lg(b, sa)} - ${lg(b, sb)})`, 'blgc');
  const pdf = x => `EXP((${sa} - 1) * LOG(GREATEST(${x}, 1e-300)) + (${sb} - 1) * LOG(GREATEST(1 - ${x}, 1e-300)) + ${lgC})`;
  return newton(b, x0, vp, x => betaCDF(b, sa, sb, x), pdf, 'logit');
}

Object.assign(emitters, {
  t_inv: (b, [p, degrees]) => {
    const df = b.let(`ROUND(${degrees}, 0)`, 'tdf'), sdf = b.let(`GREATEST(${df}, 1)`, 'tsdf');
    const res = tInv(b, p, sdf);
    return domain(`${df} >= 1 AND ${p} > 0 AND ${p} < 1`, res);
  },
  t_inv_2t: (b, [p, degrees]) => {
    const df = b.let(`ROUND(${degrees}, 0)`, 'tdf'), sdf = b.let(`GREATEST(${df}, 1)`, 'tsdf');
    const res = tInv(b, `(1 - ${p} / 2)`, sdf);
    return domain(`${df} >= 1 AND ${p} > 0 AND ${p} <= 1`, `CASE WHEN ${p} = 1 THEN 0e0 ELSE ${res} END`);
  },
  chisq_inv: (b, [p, degrees]) => {
    const k = b.let(`ROUND(${degrees}, 0)`, 'ck'), sk = b.let(`GREATEST(${k}, 1)`, 'csk');
    const res = chisqInv(b, p, sk);
    return domain(`${k} BETWEEN 1 AND 1e10 AND ${p} >= 0 AND ${p} < 1`, `CASE WHEN ${p} = 0 THEN 0e0 ELSE ${res} END`);
  },
  chisq_inv_rt: (b, [p, degrees]) => {
    const k = b.let(`ROUND(${degrees}, 0)`, 'ck'), sk = b.let(`GREATEST(${k}, 1)`, 'csk');
    const res = chisqInv(b, `(1 - ${p})`, sk);
    return domain(`${k} BETWEEN 1 AND 1e10 AND ${p} > 0 AND ${p} <= 1`, `CASE WHEN ${p} = 1 THEN 0e0 ELSE ${res} END`);
  },
  beta_inv: (b, [p, a, bb, lo = '0e0', hi = '1e0']) => {
    const res = betaInv(b, p, a, bb);
    return domain(`${p} > 0 AND ${p} <= 1 AND ${a} > 0 AND ${bb} > 0 AND ${hi} > ${lo}`,
      `CASE WHEN ${p} = 1 THEN ${hi} ELSE ${lo} + (${hi} - ${lo}) * ${res} END`);
  },
  confidence_t: (b, [alpha, sd, n]) => {
    const size = b.let(`ROUND(${n}, 0)`, 'csz'), ssz = b.let(`GREATEST(${size}, 2)`, 'cssz');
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
  const vs = args.map((_, i) => `st_a${i}`);
  return b.finish(emit(b, vs));
}

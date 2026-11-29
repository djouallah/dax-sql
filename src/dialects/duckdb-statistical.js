// Scalar expressions (including column arguments), with no extension, UDF or session setup.
// Single-element transforms bind intermediate results once, also inside numerical iterations.
const bind = (name, value, body) => `list_transform([${value}], lambda ${name}: ${body(name)})[1]`;
const fold = (range, state, i, start, body) =>
  `list_reduce((${range})::DOUBLE[], lambda ${state}, ${i}: ${body}, (${start})::DOUBLE)`;
const pack = obj => `struct_pack(${Object.entries(obj).map(([k, v]) => `${k} := (${v})`).join(', ')})`;
const pdfNormal = z => `(exp(-0.5*pow(${z},2))/sqrt(2*pi()))`;
const domain = (test, expr, name) => `(CASE WHEN ${test} THEN ${expr} ELSE error('${name}: argument outside distribution domain') END)`;
// Bound per-row list allocation for enormous shape parameters rather than exhausting the engine.
const backwards = n => `range(cast(if(${n}<=32768,ceil(${n}),error('distribution exceeds numerical iteration limit')) AS BIGINT),0,-1)`;

// Regularized incomplete gamma. Below a+1 use the convergent exponential series;
// above it evaluate the upper tail's continued fraction backwards. Compute the small
// tail directly instead of losing it to subtraction from one.
function gammaTail(a, x, upper) {
  return bind('dax_g', pack({ a, x }), g => {
    const A = `${g}.a`, X = `${g}.x`;
    const front = `exp(${A}*ln(${X})-${X}-lgamma(${A}))`;
    const steps = backwards(`(48+14*sqrt(${A}))`);
    const p = `(${front}/${A}*${fold(steps, 'dax_s', 'dax_i', '1', `1+${X}*dax_s/(${A}+dax_i)`)})`;
    const q = `(${front}/(${X}+1-${A}+${fold(steps, 'dax_s', 'dax_i', '0',
      `dax_i*(${A}-dax_i)/(${X}+1-${A}+2*dax_i+dax_s)`) }))`;
    return `CASE WHEN ${X}=0 THEN ${upper ? 1 : 0} WHEN isinf(${X}) THEN ${upper ? 0 : 1}
      WHEN ${X}<${A}+1 THEN ${upper ? `1-${p}` : p} ELSE ${upper ? q : `1-${q}`} END`;
  });
}

// I_x(a,b): the incomplete beta continued fraction with its even and odd terms paired.
// Symmetry keeps the fraction on the rapidly converging side of its turning point.
function betaCDF(a, b, x) {
  return bind('dax_b', pack({ a, b, x }), v => {
    const flip = `${v}.x>(${v}.a+1)/(${v}.a+${v}.b+2)`;
    const swapped = bind('dax_k', pack({
      a: `if(${flip},${v}.b,${v}.a)`, b: `if(${flip},${v}.a,${v}.b)`, x: `if(${flip},1-${v}.x,${v}.x)`,
    }), k => {
      const A = `${k}.a`, B = `${k}.b`, X = `${k}.x`, m = 'dax_j';
      const d = `(${A}+2*${m})`;
      const even = `${m}*(${B}-${m})*${X}/((${d}-1)*${d})`;
      const odd = `-(${A}+${m}-1)*(${A}+${B}+${m}-1)*${X}/((${d}-2)*(${d}-1))`;
      const cf = fold(backwards(`(32+4*pow(least(${A},${B}),1.0/3))`),
        'dax_frac', m, '1', `1+${odd}/(1+${even}/dax_frac)`);
      return `(exp(lgamma(${A}+${B})-lgamma(${A})-lgamma(${B})+${A}*ln(${X})+${B}*ln(1-${X}))/(${A}*${cf}))`;
    });
    return `CASE WHEN ${v}.x<=0 THEN 0 WHEN ${v}.x>=1 THEN 1 ELSE ${bind('dax_tail', swapped, t => `if(${flip},1-${t},${t})`)} END`;
  });
}

// Bisect in log space: a fixed absolute tolerance on the untransformed abscissa would
// collapse small tail probabilities to zero. The first midpoint splits [log(min),log(max)].
function inverse(max, below) {
  return bind('dax_hi', `ln(${max})`, h => `exp(${fold('range(1,63)', 'dax_mid', 'dax_step',
    `(${h}-745)/2`, `dax_mid+if(${below('exp(dax_mid)')},1,-1)*(${h}+745)*pow(0.5,dax_step+1)`)})`);
}

function gammaInv(a, p, upper) {
  // Chernoff's upper bound for a unit-scale gamma variable.
  const u = `(-ln(${upper ? p : `(1-(${p}))`}))`;
  const max = `(1+(${a})+sqrt(2*(${a})*${u})+${u})`;
  return inverse(max, x => `${gammaTail(a, x, upper)}${upper ? '>' : '<'}(${p})`);
}
function normalInv(p) {
  return bind('dax_np', p, v => `CASE WHEN ${v}=0.5 THEN 0 ELSE sign(${v}-0.5)*sqrt(2*
    if(abs(${v}-0.5)<0.25,${gammaInv('0.5', `(2*abs(${v}-0.5))`, false)},${gammaInv('0.5', `(2*least(${v},1-${v}))`, true)})) END`);
}
function absTInv(twoTail, df) {
  // The positive t with P(|T| >= t) = p. For p near one invert the complementary
  // beta instead: its small result represents 1-z without catastrophic cancellation.
  return bind('dax_tq', twoTail, p => {
    const a = `(${df}/2)`, small = `${p}<=0.5`;
    const z = inverse('1.0', x => `${betaCDF(`if(${small},${a},0.5)`, `if(${small},0.5,${a})`, x)} < least(${p},1-${p})`);
    return `CASE WHEN ${p}=1 THEN 0 ELSE ${bind('dax_z', z, v => `sqrt(${df}*if(${small},(1-${v})/${v},${v}/(1-${v})))`)} END`;
  });
}

const emitters = {
  norm_dist: ([x, m, s, cum]) => domain(`${s}>0`, bind('dax_z', `((${x}-${m})/${s})`, z =>
    `if(${cum}<>0,${bind('dax_q', `0.5*${gammaTail('0.5', `(${z}*${z}/2)`, true)}`, q => `if(${z}<0,${q},1-${q})`)},${pdfNormal(z)}/${s})`), 'NORM.DIST'),
  norm_inv: ([p, m, s]) => domain(`${p}>0 AND ${p}<1 AND ${s}>0`, `(${m}+${s}*${normalInv(p)})`, 'NORM.INV'),
  expon_dist: ([x, rate, cum]) => domain(`${x}>=0 AND ${rate}>0`, `if(${cum}<>0,1-exp(-${rate}*${x}),${rate}*exp(-${rate}*${x}))`, 'EXPON.DIST'),
  poisson_dist: ([x, mean, cum]) => domain(`${x}>=0 AND ${mean}>=0`,
    `CASE WHEN ${mean}=0 THEN if(${cum}<>0 OR round(${x})=0,1,0) WHEN ${cum}<>0 THEN ${gammaTail(`(round(${x})+1)`, mean, true)}
    ELSE exp(round(${x})*ln(${mean})-${mean}-lgamma(round(${x})+1)) END`, 'POISSON.DIST'),
  beta_dist: ([v, a, b, cum, lo = '0', hi = '1']) => domain(`${a}>0 AND ${b}>0 AND ${hi}>${lo} AND ${v} BETWEEN ${lo} AND ${hi}`,
    bind('dax_bx', `((${v}-${lo})/(${hi}-${lo}))`, x => `CASE WHEN ${cum}<>0 THEN ${betaCDF(a, b, x)}
    WHEN ${x}=0 THEN if(${a}=1,${b}/(${hi}-${lo}),if(${a}>1,0,'Infinity'::DOUBLE))
    WHEN ${x}=1 THEN if(${b}=1,${a}/(${hi}-${lo}),if(${b}>1,0,'Infinity'::DOUBLE))
    ELSE exp((${a}-1)*ln(${x})+(${b}-1)*ln(1-${x})+lgamma(${a}+${b})-lgamma(${a})-lgamma(${b}))/(${hi}-${lo}) END`), 'BETA.DIST'),
  beta_inv: ([p, a, b, lo = '0', hi = '1']) => {
    const flip = `${p}>0.5`;
    const z = inverse('1.0', x => `${betaCDF(`if(${flip},${b},${a})`, `if(${flip},${a},${b})`, x)} < least(${p},1-${p})`);
    return domain(`${p}>0 AND ${p}<=1 AND ${a}>0 AND ${b}>0 AND ${hi}>${lo}`,
      `CASE WHEN ${p}=1 THEN ${hi} ELSE ${bind('dax_z', z, t => `if(${flip},${hi}-(${hi}-${lo})*${t},${lo}+(${hi}-${lo})*${t})`)} END`, 'BETA.INV');
  },
};
emitters.norm_s_dist = ([x, cum]) => emitters.norm_dist([x, '0', '1', cum]);
emitters.norm_s_inv = ([p]) => emitters.norm_inv([p, '0', '1']);
for (const name of ['t_dist', 't_dist_rt', 't_dist_2t', 't_inv', 't_inv_2t']) {
  emitters[name] = ([x, degrees, cum]) => {
    const df = `round(${degrees})`, valid = `${df}>=1`;
    if (name.startsWith('t_inv')) {
      const two = name === 't_inv_2t';
      return domain(`${valid} AND ${x}>0 AND ${x}${two ? '<=' : '<'}1`, two ? absTInv(x, df)
        : `(sign(${x}-0.5)*${absTInv(`(2*least(${x},1-${x}))`, df)})`, name);
    }
    const tail = `CASE WHEN abs(${x})<1 THEN 1-${betaCDF('0.5', `(${df}/2)`, `(pow(${x},2)/(${df}+pow(${x},2)))`)}
      ELSE ${betaCDF(`(${df}/2)`, '0.5', `(${df}/(${df}+pow(${x},2)))`)} END`;
    if (name === 't_dist_2t') return domain(`${valid} AND ${x}>=0`, tail, name);
    const rt = name === 't_dist_rt';
    const cdf = bind('dax_tt', `(0.5*${tail})`, v => `if(${x}${rt ? '>=' : '<'}0,${v},1-${v})`);
    const pdf = `exp(lgamma((${df}+1)/2)-lgamma(${df}/2)-0.5*ln(${df}*pi())-((${df}+1)/2)*ln(1+pow(${x},2)/${df}))`;
    return domain(valid, rt ? cdf : `if(${cum}<>0,${cdf},${pdf})`, name);
  };
}
for (const name of ['chisq_dist', 'chisq_dist_rt', 'chisq_inv', 'chisq_inv_rt']) {
  emitters[name] = ([x, degrees, cum]) => {
    const df = `round(${degrees})`, a = `(${df}/2)`, upper = name.endsWith('_rt'), valid = `${df} BETWEEN 1 AND 1e10`;
    if (name.includes('inv')) return domain(`${valid} AND ${x} BETWEEN 0 AND 1 AND ${x}<>${upper ? 0 : 1}`,
      `if(${x}=${upper ? 1 : 0},0,2*${gammaInv(a, x, upper)})`, name);
    const cdf = gammaTail(a, `(${x}/2)`, upper);
    const pdf = `CASE WHEN ${x}=0 THEN if(${df}=2,0.5,if(${df}>2,0,'Infinity'::DOUBLE))
      ELSE 0.5*exp((${a}-1)*ln(${x}/2)-${x}/2-lgamma(${a})) END`;
    return domain(`${valid} AND ${x}>=0`, upper ? cdf : `if(${cum}<>0,${cdf},${pdf})`, name);
  };
}
for (const name of ['confidence_norm', 'confidence_t']) {
  emitters[name] = ([alpha, sd, n]) => {
    const t = name === 'confidence_t', size = `round(${n})`;
    const critical = t ? absTInv(alpha, `(${size}-1)`) : `sqrt(2*${gammaInv('0.5', alpha, true)})`;
    return domain(`${alpha}>0 AND ${alpha}<1 AND ${sd}>0 AND ${size}>=${t ? 2 : 1}`, `(${critical}*${sd}/sqrt(${size}))`, name);
  };
}

export function statisticalSQL(name, args, nodes) {
  const emit = name.startsWith('dax_') && Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) return null;
  return bind('dax_arg', pack(Object.fromEntries(args.map((a, i) => [`v${i}`, `cast(${a} AS DOUBLE)`]))),
    v => emit(args.map((_, i) => `${v}.v${i}`)));
}

// DAX's statistical distributions (dax_norm_dist, ...) for Polars SQL: no lgamma, no recursive
// CTE, and no nested lambdas referencing outer lambda parameters. Log-gamma uses Lanczos's 9-term
// approximation (accurate to ~1e-15), incomplete gamma and beta use a single flat
// array_sum(array_transform(range(0, n), lambda dax_k: ...)) power series, and multi-step Newton
// inverses bind each stage in an uncorrelated chain of FROM (SELECT *, ... FROM (...)) subqueries
// so SQL size stays linear. Polars evaluates untaken CASE branches, so every branch's LN/SQRT/range
// input is clamped to its valid domain.

const fl = x => `CAST(${x} AS DOUBLE PRECISION)`;
const NAN = "CAST('NaN' AS DOUBLE PRECISION)";

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7].map(c => (/e/.test(String(c)) ? String(c) : `${c}e0`));

// log Γ(x) of an x above 0 (in every branch, taken or not), inline (no nested lambdas: safe inside
// array_transform(range(...))): Lanczos's sum for Γ(x + 1), over x.
const lgamma = x => `(0.9189385332046727e0 + (${x} + 0.5e0) * LN(${x} + 7.5e0) - (${x} + 7.5e0) + LN((${LANCZOS[0]}${LANCZOS.slice(1).map((c, i) => ` + ${c} / (${x} + ${i + 1}e0)`).join('')}) / ${x}))`;
const LG_HALF = '0.5723649429247001e0'; // log Γ(1/2)
const logBeta = (x, y) => `(${lgamma(`(${x} + ${y})`)} - ${lgamma(x)} - ${lgamma(y)})`; // log Γ(x + y) - log Γ(x) - log Γ(y)

const TSQL_NAN = 'CAST(-1.7976931348623157E+308 AS FLOAT)';
const asTsql = s => s
  .replaceAll("CAST('NaN' AS DOUBLE PRECISION)", TSQL_NAN)
  .replaceAll("CAST('Infinity' AS DOUBLE PRECISION)", TSQL_NAN)
  .replaceAll('DOUBLE PRECISION', 'FLOAT')
  .replace(/\bLN\(/g, 'LOG(')
  .replace(/\bCEIL\(/g, 'CEILING(');

const asSpark = s => s.replaceAll('DOUBLE PRECISION', 'DOUBLE');

// Staged builder: when inputs are uncorrelated, each let() adds a CTE layer so every intermediate
// is computed once; when inputs reference outer columns, inlines.
class Builder {
  constructor(inline, df = false, tsql = false, spark = false) {
    this.inline = inline;
    this.df = df || tsql;
    this.tsql = tsql;
    this.spark = spark;
    this.sign = spark || (df && !tsql) ? 'signum' : 'SIGN';
    this.stages = [];
    this.cols = [];
    this.layerCols = [];
    this.n = 0;
  }
  // The function's arguments, each a column of its own (two RAND() are two draws). From then on an
  // expression met again is the column it was.
  args(xs, cast) {
    const vs = xs.map((x, i) => this.let(cast(x), `a${i}`));
    this.known = new Map();
    return vs;
  }
  let(expr, p = 's') {
    if (this.inline) return `(${expr})`;
    if (/^[a-zA-Z_]\w*$/.test(expr)) return expr;
    if (this.known?.has(expr)) return this.known.get(expr);
    const name = `dax_${p}${++this.n}`;
    this.known?.set(expr, name);
    const last = this.stages.at(-1);
    if (!last || last.sum || this.layerCols.some(c => expr.includes(c))) {
      this.stages.push({ items: [`${expr} AS ${name}`] });
      this.layerCols = [name];
    } else {
      last.items.push(`${expr} AS ${name}`);
      this.layerCols.push(name);
    }
    this.cols.push(name);
    return name;
  }
  sum(nExpr, termExpr, p = 's') {
    if (this.spark) return this.let(`AGGREGATE(CASE WHEN CAST(${nExpr} AS BIGINT) > 0 THEN SEQUENCE(CAST(0 AS BIGINT), CAST(${nExpr} AS BIGINT) - 1) ELSE CAST(ARRAY() AS ARRAY<BIGINT>) END, CAST(0 AS DOUBLE), (dax_acc, dax_k) -> dax_acc + (${termExpr}))`, p);
    if (!this.df) return this.let(`array_sum(array_transform(range(CAST(0 AS BIGINT), ${nExpr}), lambda dax_k: ${termExpr}))`, p);
    if (this.inline) return `(SELECT SUM(${termExpr}) FROM generate_series(0, 200) AS dax_t(dax_k) WHERE dax_k < ${nExpr})`;
    const name = `dax_${p}${++this.n}`;
    this.stages.push({ sum: true, n: nExpr, term: termExpr, name, prevCols: [...this.cols] });
    this.layerCols = [name];
    this.cols.push(name);
    return name;
  }
  finish(expr) {
    const tr = s => (this.spark ? asSpark(s) : s);
    if (this.inline || !this.stages.length) return tr(`(${expr})`);
    const hint = this.spark ? '/*+ COALESCE(1) */ ' : '';
    const ctes = [`dax_b0 AS (SELECT ${hint}${this.stages[0].items.join(', ')})`];
    for (let i = 1; i < this.stages.length; i++) {
      const st = this.stages[i];
      if (st.sum) {
        const carry = st.prevCols.map(c => `MAX(${c}) AS ${c}`).join(', ');
        ctes.push(`dax_b${i} AS (SELECT ${carry}, SUM(${st.term}) AS ${st.name} FROM (SELECT *, UNNEST(range(CAST(0 AS BIGINT), CAST(${st.n} AS BIGINT))) AS dax_k FROM dax_b${i - 1}))`);
      } else ctes.push(`dax_b${i} AS (SELECT ${hint}*, ${st.items.join(', ')} FROM dax_b${i - 1})`);
    }
    return tr(`(WITH ${ctes.join(', ')} SELECT ${expr} FROM dax_b${this.stages.length - 1})`);
  }
  lift(expr, src, rid, alias, addCte) {
    const tr = s => (this.tsql ? asTsql(s) : this.spark ? asSpark(s) : s);
    const hint = this.spark ? '/*+ COALESCE(1) */ ' : '';
    let prev = alias('st'), sumCount = 0;
    addCte({ name: prev, sql: `SELECT ${hint}${rid}, ${this.stages[0].items.map((it, idx) => (idx < this.argCount ? it : tr(it))).join(', ')} FROM ${src}` });
    for (let i = 1; i < this.stages.length; i++) {
      const st = this.stages[i], next = alias('st');
      if (st.sum) {
        sumCount++;
        const carry = st.prevCols.map(c => `MAX(${c}) AS ${c}`).join(', ');
        const gen = this.tsql
          ? `(SELECT _p.*, _g.value AS dax_k FROM ${prev} AS _p CROSS APPLY GENERATE_SERIES(CAST(0 AS BIGINT), COALESCE(CAST(${st.n} AS BIGINT), CAST(1 AS BIGINT)) - 1) AS _g) AS _u`
          : `(SELECT *, UNNEST(range(CAST(0 AS BIGINT), COALESCE(CAST(${st.n} AS BIGINT), CAST(1 AS BIGINT)))) AS dax_k FROM ${prev}) AS _u`;
        addCte({ name: next, sql: tr(`SELECT ${rid}, ${carry}, SUM(${st.term}) AS ${st.name} FROM ${gen} GROUP BY ${rid}`), temp: this.tsql && sumCount === 2 });
      } else addCte({ name: next, sql: tr(`SELECT ${hint}*, ${st.items.join(', ')} FROM ${prev}`) });
      prev = next;
    }
    const res = alias('st');
    addCte({ name: res, sql: tr(`SELECT ${hint}${rid}, CAST(${expr} AS ${this.tsql ? 'FLOAT' : this.spark ? 'DOUBLE' : 'DOUBLE PRECISION'}) AS val FROM ${prev}`) });
    return { cte: res, col: 'val', recursive: false };
  }
}

// Regularized lower incomplete gamma P(a, x) = e^-x x^a sum_{k=0}^n x^k / Γ(a + k + 1). lgA: log Γ(a),
// where it is had already (a above 0).
function gammaP(b, a, x, lgA = null) {
  if (b.spark) {
    const A = lgA ? a : b.let(`GREATEST(${a}, 1e-15)`, 'ga');
    const X = b.let(`CASE WHEN (${x}) > 0e0 THEN (${x}) ELSE 1e0 END`, 'gx');
    const front = b.let(`EXP(${A} * LN(${X}) - ${X} - ${lgA ?? lgamma(A)})`, 'gf');
    const steps = `SEQUENCE(CAST(LEAST(CEIL(48e0 + 14e0 * SQRT(${A})), 32768e0) AS BIGINT), 1L, -1L)`;
    const p = `(${front} / ${A} * AGGREGATE(${steps}, 1.0e0, (dax_s, dax_i) -> 1.0e0 + ${X} * dax_s / (${A} + CAST(dax_i AS DOUBLE))))`;
    const q = `(${front} / (${X} + 1.0e0 - ${A} + AGGREGATE(${steps}, 0.0e0, (dax_s, dax_i) -> CAST(dax_i AS DOUBLE) * (${A} - CAST(dax_i AS DOUBLE)) / (${X} + 1.0e0 - ${A} + 2.0e0 * CAST(dax_i AS DOUBLE) + dax_s))))`;
    return `(CASE WHEN (${x}) <= 0e0 THEN 0e0 WHEN (${x}) >= ${A} + 1.0e0 THEN LEAST(GREATEST(1.0e0 - ${q}, 0e0), 1e0) ELSE LEAST(GREATEST(${p}, 0e0), 1e0) END)`;
  }
  const A = b.let(`GREATEST(${a}, 1e-15)`, 'ga');
  const X = b.let(`CASE WHEN (${x}) > 0e0 THEN (${x}) ELSE 1e0 END`, 'gx');
  const lnX = b.let(`LN(${X})`, 'glx');
  const n = b.let(`CAST(GREATEST(LEAST(CEIL(${X} + 10e0 * SQRT(${X}) + 50e0), 200000e0), 1e0) AS BIGINT)`, 'gn');
  const s = b.sum(n, `EXP(${A} * ${lnX} - ${X} + CAST(dax_k AS DOUBLE PRECISION) * ${lnX} - ${lgamma(`(${A} + CAST(dax_k AS DOUBLE PRECISION) + 1e0)`)})`, 'gs');
  return b.let(`CASE WHEN (${x}) <= 0e0 THEN 0e0 WHEN (${x}) > ${A} + 40e0 * SQRT(${A}) + 100e0 THEN 1e0 ELSE LEAST(${s}, 1e0) END`, 'gp');
}

// Regularized incomplete beta I_x(a, b) via continued fraction (Spark) or power series (Polars/T-SQL).
// lgBeta: log Γ(a + b) - log Γ(a) - log Γ(b), for the continued fraction.
function betaCDF(b, a, bb, x, lgBeta) {
  if (b.spark) {
    const a0 = b.let(`GREATEST(${a}, 1e-15)`, 'ba');
    const b0 = b.let(`GREATEST(${bb}, 1e-15)`, 'bb');
    const x0 = b.let(`CAST(${x} AS DOUBLE)`, 'bx0');
    const flip = `(CASE WHEN ${x0} > (${a0} + 1e0) / (${a0} + ${b0} + 2e0) THEN 1 ELSE 0 END)`;
    const A = b.let(`CASE WHEN ${flip} = 1 THEN ${b0} ELSE ${a0} END`, 'bA');
    const B = b.let(`CASE WHEN ${flip} = 1 THEN ${a0} ELSE ${b0} END`, 'bB');
    const X = b.let(`CASE WHEN ${x0} <= 0e0 OR ${x0} >= 1e0 THEN 0.5e0 WHEN ${flip} = 1 THEN 1e0 - ${x0} ELSE ${x0} END`, 'bX');
    const steps = `SEQUENCE(CAST(LEAST(CEIL(32e0 + 4e0 * POWER(LEAST(${A}, ${B}), 1.0e0 / 3.0e0)), 32768e0) AS BIGINT), 1L, -1L)`;
    const d = `(${A} + 2.0e0 * CAST(dax_m AS DOUBLE))`;
    const even = `(CAST(dax_m AS DOUBLE) * (${B} - CAST(dax_m AS DOUBLE)) * ${X} / ((${d} - 1.0e0) * ${d}))`;
    const odd = `(-(${A} + CAST(dax_m AS DOUBLE) - 1.0e0) * (${A} + ${B} + CAST(dax_m AS DOUBLE) - 1.0e0) * ${X} / ((${d} - 2.0e0) * (${d} - 1.0e0)))`;
    const cf = `AGGREGATE(${steps}, 1.0e0, (dax_f, dax_m) -> 1.0e0 + ${odd} / (1.0e0 + ${even} / dax_f))`;
    const tail = `(EXP(${lgBeta} + ${A} * LN(${X}) + ${B} * LN(1.0e0 - ${X})) / (${A} * ${cf}))`;
    return `(CASE WHEN ${x0} <= 0e0 THEN 0e0 WHEN ${x0} >= 1e0 THEN 1e0 ELSE ABS(CAST(${flip} AS DOUBLE) - LEAST(GREATEST(${tail}, 0e0), 1e0)) END)`;
  }
  const a0 = b.let(`GREATEST(${a}, 1e-15)`, 'ba');
  const b0 = b.let(`GREATEST(${bb}, 1e-15)`, 'bb');
  const flip = b.let(`CASE WHEN (${x}) > (${a0} + 1e0) / (${a0} + ${b0} + 2e0) THEN 1 ELSE 0 END`, 'bf');
  const A = b.let(`CASE WHEN ${flip} = 1 THEN ${b0} ELSE ${a0} END`, 'bA');
  const B = b.let(`CASE WHEN ${flip} = 1 THEN ${a0} ELSE ${b0} END`, 'bB');
  const X = b.let(`CASE WHEN (${x}) <= 0e0 OR (${x}) >= 1e0 THEN 0.5e0 WHEN ${flip} = 1 THEN 1e0 - (${x}) ELSE (${x}) END`, 'bX');
  const lnX = b.let(`LN(${X})`, 'blx');
  const ln1X = b.let(`LN(1e0 - ${X})`, 'bl1x');
  const lgB = b.let(lgamma(B), 'blgb');
  const n = b.let(`CAST(GREATEST(LEAST(CEIL(45e0 / (-${lnX}) + 3e0 * (${A} + ${B}) + 50e0), 500000e0), 1e0) AS BIGINT)`, 'bn');
  const sum = b.sum(n, `EXP(${A} * ${lnX} + ${B} * ${ln1X} + CAST(dax_k AS DOUBLE PRECISION) * ${lnX} + ${lgamma(`(${A} + ${B} + CAST(dax_k AS DOUBLE PRECISION))`)} - ${lgamma(`(${A} + CAST(dax_k AS DOUBLE PRECISION) + 1e0)`)} - ${lgB})`, 'bs');
  return b.let(`CASE WHEN (${x}) <= 0e0 THEN 0e0 WHEN (${x}) >= 1e0 THEN 1e0 WHEN ${flip} = 1 THEN 1e0 - LEAST(${sum}, 1e0) ELSE LEAST(${sum}, 1e0) END`, 'bc');
}

const phi = (b, z) => {
  const v = b.let(z, 'pz');
  const g = gammaP(b, '0.5e0', `(${v} * ${v} / 2e0)`, LG_HALF);
  return b.let(`CASE WHEN ${v} >= 9e0 THEN 1e0 WHEN ${v} <= -39e0 THEN 0e0 ELSE (0.5e0 + ${b.sign}(${v}) * 0.5e0 * ${g}) END`, 'phi');
};
const pdfNormal = z => `(EXP(-0.5e0 * (${z}) * (${z})) / SQRT(2e0 * PI()))`;

const A = [-3.969683028665376e+01, 2.209460984245205e+02, -2.759285104469687e+02, 1.383577518672690e+02, -3.066479806614716e+01, 2.506628277459239e+00];
const B = [-5.447609879822406e+01, 1.615858368580409e+02, -1.556989798598866e+02, 6.680131188771972e+01, -1.328068155288572e+01];
const C = [-7.784894002430293e-03, -3.223964580411365e-01, -2.400758277161838e+00, -2.549732539343734e+00, 4.374664141464968e+00, 2.938163982698783e+00];
const D = [7.784695709041462e-03, 3.224671290700398e-01, 2.445134137142996e+00, 3.754408661907416e+00];
const horner = (cs, x) => cs.slice(1).reduce((acc, c) => `(${acc} * ${x} + ${c})`, String(cs[0]));

function acklam(b, p) {
  const v = b.let(`LEAST(GREATEST(${p}, 1e-300), 1e0 - 1e-16)`, 'ap');
  const q = b.let(`SQRT(-2e0 * LN(CASE WHEN ${v} < 0.5e0 THEN ${v} ELSE 1e0 - ${v} END))`, 'aq');
  const c = b.let(`(${v} - 0.5e0)`, 'ac');
  const r = b.let(`(${c} * ${c})`, 'ar');
  const tail = `${horner(C, q)} / (${horner(D, q)} * ${q} + 1e0)`;
  return b.let(`CASE WHEN ${v} < 0.02425e0 THEN ${tail} WHEN ${v} > 0.97575e0 THEN -(${tail}) ELSE ${horner(A, r)} * ${c} / (${horner(B, r)} * ${r} + 1e0) END`, 'az');
}

function normalInv(b, p) {
  const v = b.let(`LEAST(GREATEST(${p}, 1e-300), 1e0 - 1e-16)`, 'np');
  let x = acklam(b, v);
  const steps = b.inline ? 1 : 2;
  for (let i = 0; i < steps; i++) {
    const f = phi(b, x);
    x = b.let(`(${x} - (${f} - ${v}) / NULLIF(${pdfNormal(x)}, 0e0))`, 'nx');
  }
  return b.let(`CASE WHEN ${v} = 0.5e0 THEN 0e0 ELSE ${x} END`, 'ni');
}

const round0 = (b, x) => `(${b.sign}(${x}) * FLOOR(ABS(${x}) + 0.5e0))`;
const domain = (test, expr) => `CASE WHEN ${test} THEN ${expr} ELSE ${NAN} END`;

function newton(b, x0, p, F, f, space = 'x') {
  const to = { x: x => x, log: x => `LN(GREATEST(${x}, 1e-300))`, logit: x => `LN(LEAST(GREATEST(${x}, 1e-300), 1e0 - 1e-16) / (1e0 - LEAST(GREATEST(${x}, 1e-300), 1e0 - 1e-16)))` }[space];
  const from = { x: u => u, log: u => `EXP(LEAST(GREATEST(${u}, -700e0), 700e0))`, logit: u => `(1e0 / (1e0 + EXP(-LEAST(GREATEST(${u}, -700e0), 700e0))))` }[space];
  const dxdu = { x: () => '1e0', log: x => x, logit: x => `(${x} * (1e0 - ${x}))` }[space];
  let u = b.let(to(x0), 'nu');
  const steps = b.inline ? 1 : 4;
  for (let i = 0; i < steps; i++) {
    const x = b.let(from(u), 'nx');
    const fx = F(x);
    u = b.let(`(${u} - (${fx} - ${p}) / NULLIF(${f(x)} * ${dxdu(x)}, 0e0))`, 'nu');
  }
  return b.let(from(u), 'nr');
}

// log Γ((df + 1)/2) and log Γ(df/2), df 1 or more, and what the density and the tails take of them.
const tGammas = (b, df) => [b.let(lgamma(`((${df} + 1e0) / 2e0)`), 'tlg1'), b.let(lgamma(`(${df} / 2e0)`), 'tlg2')];
const tTails = (b, x, df) => {
  const lgBeta = b.spark ? `(${tGammas(b, df).join(' - ')} - ${LG_HALF})` : null;
  return betaCDF(b, `(${df} / 2e0)`, '0.5e0', `(${df} / (${df} + (${x}) * (${x})))`, lgBeta);
};
const tCDF = (b, x, df, rt = false) => {
  if (b.spark) {
    return `(ABS((CASE WHEN (${x}) ${rt ? '>=' : '<'} 0e0 THEN 0e0 ELSE 1e0 END) - 0.5e0 * ${tTails(b, x, df)}))`;
  }
  const v = b.let(`(0.5e0 * ${tTails(b, x, df)})`, 'tc');
  return b.let(`CASE WHEN (${x}) ${rt ? '>=' : '<'} 0e0 THEN ${v} ELSE 1e0 - ${v} END`, 'tcf');
};
const tPDF = (b, x, df) => {
  const [lg1, lg2] = tGammas(b, df);
  return `EXP(${lg1} - ${lg2} - 0.5e0 * LN(${df} * PI()) - ((${df} + 1e0) / 2e0) * LN(1e0 + (${x}) * (${x}) / ${df}))`;
};

function tInv(b, p, df) {
  const z = acklam(b, p);
  const t0 = b.let(`(${z} + (POWER(${z}, 3e0) + ${z}) / (4e0 * ${df}) + (5e0 * POWER(${z}, 5e0) + 16e0 * POWER(${z}, 3e0) + 3e0 * ${z}) / (96e0 * POWER(${df}, 2e0)) + (3e0 * POWER(${z}, 7e0) + 19e0 * POWER(${z}, 5e0) + 17e0 * POWER(${z}, 3e0) - 15e0 * ${z}) / (384e0 * POWER(${df}, 3e0)))`, 't0');
  const res = newton(b, t0, p, x => tCDF(b, x, df), x => tPDF(b, x, df));
  return `CASE WHEN (${p}) = 0.5e0 THEN 0e0 ELSE ${res} END`;
}

function chisqInv(b, p, k) {
  const z = acklam(b, p);
  const x0 = b.let(`(${k} * POWER(GREATEST(1e0 - 2e0 / (9e0 * ${k}) + ${z} * SQRT(2e0 / (9e0 * ${k})), 0.05e0), 3e0))`, 'cx0');
  const a = b.let(`(${k} / 2e0)`, 'ca');
  const lga = b.let(lgamma(a), 'clga');
  return newton(b, x0, p, x => gammaP(b, a, `(${x} / 2e0)`, lga), x => `(0.5e0 * EXP((${a} - 1e0) * LN(GREATEST(${x} / 2e0, 1e-300)) - ${x} / 2e0 - ${lga}))`, 'log');
}

function betaInv(b, p, a, bb) {
  const cp = b.let(`LEAST(GREATEST(${p}, 1e-300), 1e0 - 1e-16)`, 'bcp');
  const sa = b.let(`GREATEST(${a}, 1e-15)`, 'bsa');
  const sb = b.let(`GREATEST(${bb}, 1e-15)`, 'bsb');
  const t = b.let(`SQRT(-2e0 * LN(CASE WHEN ${cp} < 0.5e0 THEN ${cp} ELSE 1e0 - ${cp} END))`, 'bt');
  const z = b.let(`(CASE WHEN ${cp} < 0.5e0 THEN -1e0 ELSE 1e0 END * ((2.30753e0 + ${t} * 0.27061e0) / (1e0 + ${t} * (0.99229e0 + ${t} * 0.04481e0)) - ${t}))`, 'bz');
  const al = b.let(`((${z} * ${z} - 3e0) / 6e0)`, 'bal');
  const h = b.let(`(2e0 / (1e0 / GREATEST(2e0 * ${sa} - 1e0, 1e-15) + 1e0 / GREATEST(2e0 * ${sb} - 1e0, 1e-15)))`, 'bh');
  const big = `(${sa} / (${sa} + ${sb} * EXP(2e0 * (${z} * SQRT(GREATEST(${al} + ${h}, 0e0)) / ${h} - (1e0 / GREATEST(2e0 * ${sb} - 1e0, 1e-15) - 1e0 / GREATEST(2e0 * ${sa} - 1e0, 1e-15)) * (${al} + 5e0 / 6e0 - 2e0 / (3e0 * ${h}))))))`;
  const mt = b.let(`(EXP(${sa} * LN(${sa} / (${sa} + ${sb}))) / ${sa})`, 'bmt');
  const mu = b.let(`(EXP(${sb} * LN(${sb} / (${sa} + ${sb}))) / ${sb})`, 'bmu');
  const small = `CASE WHEN ${cp} < ${mt} / (${mt} + ${mu}) THEN POWER(GREATEST(${sa} * (${mt} + ${mu}) * ${cp}, 1e-300), 1e0 / ${sa}) ELSE 1e0 - POWER(GREATEST(${sb} * (${mt} + ${mu}) * (1e0 - ${cp}), 1e-300), 1e0 / ${sb}) END`;
  const x0 = b.let(`LEAST(GREATEST(CASE WHEN ${sa} >= 1e0 AND ${sb} >= 1e0 THEN ${big} ELSE ${small} END, 1e-300), 1e0 - 1e-16)`, 'bx0');
  const lgC = b.let(logBeta(sa, sb), 'blgc');
  const pdf = x => `EXP((${sa} - 1e0) * LN(GREATEST(${x}, 1e-300)) + (${sb} - 1e0) * LN(GREATEST(1e0 - ${x}, 1e-300)) + ${lgC})`;
  return newton(b, x0, cp, x => betaCDF(b, sa, sb, x, lgC), pdf, 'logit');
}

const emitters = {
  norm_dist: (b, [x, m, s, cum]) => {
    const z = b.let(`((${x} - ${m}) / NULLIF(${s}, 0e0))`, 'ndz');
    const c = phi(b, z);
    return domain(`${s} > 0e0`, `CASE WHEN ${cum} <> 0e0 THEN ${c} ELSE ${pdfNormal(z)} / ${s} END`);
  },
  norm_inv: (b, [p, m, s]) => domain(`${p} > 0e0 AND ${p} < 1e0 AND ${s} > 0e0`, `(${m} + ${s} * ${normalInv(b, p)})`),
  expon_dist: (_b, [x, rate, cum]) => domain(`${x} >= 0e0 AND ${rate} > 0e0`, `CASE WHEN ${cum} <> 0e0 THEN 1e0 - EXP(-${rate} * ${x}) ELSE ${rate} * EXP(-${rate} * ${x}) END`),
  poisson_dist: (b, [x, mean, cum]) => {
    const k = b.let(`GREATEST(${round0(b, x)}, 0e0)`, 'pk');
    const lgk = b.let(lgamma(`(${k} + 1e0)`), 'plg');
    const g = gammaP(b, `(${k} + 1e0)`, mean, lgk);
    return domain(`${x} >= 0e0 AND ${mean} >= 0e0`, `CASE WHEN ${mean} = 0e0 THEN CASE WHEN ${cum} <> 0e0 OR ${k} = 0e0 THEN 1e0 ELSE 0e0 END
      WHEN ${cum} <> 0e0 THEN 1e0 - ${g}
      ELSE EXP(${k} * LN(GREATEST(${mean}, 1e-300)) - ${mean} - ${lgk}) END`);
  },
  beta_dist: (b, [v, a, bb, cum, lo = '0e0', hi = '1e0']) => {
    const x = b.let(`((${v} - ${lo}) / NULLIF(${hi} - ${lo}, 0e0))`, 'bdx');
    const lgC = b.let(logBeta(b.let(`GREATEST(${a}, 1e-15)`, 'ba'), b.let(`GREATEST(${bb}, 1e-15)`, 'bb')), 'bdlg');
    const c = betaCDF(b, a, bb, x, lgC);
    return domain(`${a} > 0e0 AND ${bb} > 0e0 AND ${hi} > ${lo} AND ${v} BETWEEN ${lo} AND ${hi}`,
      `CASE WHEN ${cum} <> 0e0 THEN ${c}
        WHEN ${x} = 0e0 THEN CASE WHEN ${a} = 1e0 THEN ${bb} / (${hi} - ${lo}) WHEN ${a} > 1e0 THEN 0e0 ELSE CAST('Infinity' AS DOUBLE PRECISION) END
        WHEN ${x} = 1e0 THEN CASE WHEN ${bb} = 1e0 THEN ${a} / (${hi} - ${lo}) WHEN ${bb} > 1e0 THEN 0e0 ELSE CAST('Infinity' AS DOUBLE PRECISION) END
        ELSE EXP((${a} - 1e0) * LN(GREATEST(${x}, 1e-300)) + (${bb} - 1e0) * LN(GREATEST(1e0 - ${x}, 1e-300)) + ${lgC}) / (${hi} - ${lo}) END`);
  },
  confidence_norm: (b, [alpha, sd, n]) => domain(`${alpha} > 0e0 AND ${alpha} < 1e0 AND ${sd} > 0e0 AND ${round0(b, n)} >= 1e0`,
    `(${normalInv(b, `(1e0 - ${alpha} / 2e0)`)} * ${sd} / SQRT(GREATEST(${round0(b, n)}, 1e0)))`),
  t_inv: (b, [p, degrees]) => {
    const df = b.let(`GREATEST(${round0(b, degrees)}, 1e0)`, 'tdf');
    return domain(`${round0(b, degrees)} >= 1e0 AND ${p} > 0e0 AND ${p} < 1e0`, tInv(b, p, df));
  },
  t_inv_2t: (b, [p, degrees]) => {
    const df = b.let(`GREATEST(${round0(b, degrees)}, 1e0)`, 'tdf');
    return domain(`${round0(b, degrees)} >= 1e0 AND ${p} > 0e0 AND ${p} <= 1e0`, `CASE WHEN ${p} = 1e0 THEN 0e0 ELSE ${tInv(b, `(1e0 - ${p} / 2e0)`, df)} END`);
  },
  chisq_inv: (b, [p, degrees]) => {
    const k = b.let(`GREATEST(${round0(b, degrees)}, 1e0)`, 'ck');
    return domain(`${round0(b, degrees)} BETWEEN 1e0 AND 1e10 AND ${p} >= 0e0 AND ${p} < 1e0`, `CASE WHEN ${p} = 0e0 THEN 0e0 ELSE ${chisqInv(b, p, k)} END`);
  },
  chisq_inv_rt: (b, [p, degrees]) => {
    const k = b.let(`GREATEST(${round0(b, degrees)}, 1e0)`, 'ck');
    return domain(`${round0(b, degrees)} BETWEEN 1e0 AND 1e10 AND ${p} > 0e0 AND ${p} <= 1e0`, `CASE WHEN ${p} = 1e0 THEN 0e0 ELSE ${chisqInv(b, `(1e0 - ${p})`, k)} END`);
  },
  beta_inv: (b, [p, a, bb, lo = '0e0', hi = '1e0']) => domain(`${p} > 0e0 AND ${p} <= 1e0 AND ${a} > 0e0 AND ${bb} > 0e0 AND ${hi} > ${lo}`,
    `CASE WHEN ${p} = 1e0 THEN ${hi} ELSE ${lo} + (${hi} - ${lo}) * ${betaInv(b, p, a, bb)} END`),
  confidence_t: (b, [alpha, sd, n]) => {
    const size = b.let(`GREATEST(${round0(b, n)}, 2e0)`, 'cn');
    return domain(`${alpha} > 0e0 AND ${alpha} < 1e0 AND ${sd} > 0e0 AND ${round0(b, n)} >= 2e0`,
      `(${tInv(b, `(1e0 - ${alpha} / 2e0)`, `(${size} - 1e0)`)} * ${sd} / SQRT(${size}))`);
  },
};
emitters.norm_s_dist = (b, [x, cum]) => emitters.norm_dist(b, [x, '0e0', '1e0', cum]);
emitters.norm_s_inv = (b, [p]) => emitters.norm_inv(b, [p, '0e0', '1e0']);

for (const name of ['t_dist', 't_dist_rt', 't_dist_2t']) {
  emitters[name] = (b, [x, degrees, cum]) => {
    const df = b.let(`GREATEST(${round0(b, degrees)}, 1e0)`, 'tdf');
    if (name === 't_dist_2t') return domain(`${round0(b, degrees)} >= 1e0 AND ${x} >= 0e0`, tTails(b, x, df));
    const rt = name === 't_dist_rt';
    const c = tCDF(b, x, df, rt);
    return domain(`${round0(b, degrees)} >= 1e0`, rt ? c : `CASE WHEN ${cum} <> 0e0 THEN ${c} ELSE ${tPDF(b, x, df)} END`);
  };
}

for (const name of ['chisq_dist', 'chisq_dist_rt']) {
  emitters[name] = (b, [x, degrees, cum]) => {
    const df = b.let(`GREATEST(${round0(b, degrees)}, 1e0)`, 'cdf');
    const a = b.let(`(${df} / 2e0)`, 'ca');
    const lga = b.let(lgamma(a), 'clga');
    const lower = gammaP(b, a, `(${x} / 2e0)`, lga);
    const pdf = `CASE WHEN ${x} = 0e0 THEN CASE WHEN ${df} = 2e0 THEN 0.5e0 WHEN ${df} > 2e0 THEN 0e0 ELSE CAST('Infinity' AS DOUBLE PRECISION) END
      ELSE 0.5e0 * EXP((${a} - 1e0) * LN(GREATEST(${x} / 2e0, 1e-300)) - ${x} / 2e0 - ${lga}) END`;
    return domain(`${round0(b, degrees)} BETWEEN 1e0 AND 1e10 AND ${x} >= 0e0`, name === 'chisq_dist_rt' ? `(1e0 - ${lower})` : `CASE WHEN ${cum} <> 0e0 THEN ${lower} ELSE ${pdf} END`);
  };
}

export const POLARS_STATISTICAL = ['NORM.DIST', 'NORM.INV', 'NORM.S.DIST', 'NORM.S.INV', 'EXPON.DIST', 'POISSON.DIST', 'BETA.DIST',
  'CONFIDENCE.NORM', 'T.DIST', 'T.DIST.RT', 'T.DIST.2T', 'CHISQ.DIST', 'CHISQ.DIST.RT', 'T.INV', 'T.INV.2T', 'CHISQ.INV', 'CHISQ.INV.RT',
  'BETA.INV', 'CONFIDENCE.T'];

export const LIFT_STATISTICAL = [
  'dax_t_inv', 'dax_t_inv_2t', 'dax_chisq_inv', 'dax_chisq_inv_rt', 'dax_beta_inv',
  'dax_norm_inv', 'dax_norm_s_inv', 'dax_confidence_norm', 'dax_confidence_t',
];

export function liftPolarsStatistical(name, args, src, rid, alias, addCte, { df = false, tsql = false, spark = false } = {}) {
  const emit = Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) return null;
  const b = new Builder(false, df, tsql, spark);
  b.argCount = args.length;
  const castFlt = tsql ? (x => `CAST(${x} AS FLOAT)`) : spark ? (x => `CAST(${x} AS DOUBLE)`) : fl;
  const vs = b.args(args, castFlt);
  return b.lift(emit(b, vs), src, rid, alias, addCte);
}

export function polarsStatisticalSQL(name, args, { df = false, spark = false } = {}) {
  const emit = Object.hasOwn(emitters, name.slice(4)) && emitters[name.slice(4)];
  if (!emit) return null;
  const hasCol = args.some(a => /\b_c\d+\b/.test(a));
  const b = new Builder(hasCol, df, false, spark);
  const castFlt = spark ? (x => `CAST(${x} AS DOUBLE)`) : fl;
  const vs = b.args(args, castFlt);
  return b.finish(emit(b, vs));
}

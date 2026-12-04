// DAX's math functions past the common plan, as Polars SQL writes them (its SQL has the circular
// functions, EXP and LN, BIT_AND, BIT_OR and XOR; the hyperbolic ones from EXP and LN).
const d = x => `CAST(${x} AS DOUBLE PRECISION)`;
// (Rounded half away from zero; no SIGN, which DataFusion names signum.)
const whole = x => `CAST(CASE WHEN ${d(x)} < 0 THEN -FLOOR(ABS(${d(x)}) + 0.5) ELSE FLOOR(ABS(${d(x)}) + 0.5) END AS BIGINT)`;

const LANCZOS = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
// log-gamma of x >= 1 (the arguments here: a count plus one).
const lgamma = x => `(0.91893853320467274 + ((${x}) - 0.5) * LN((${x}) + 6.5) - ((${x}) + 6.5) + LN(${LANCZOS[0]}${LANCZOS.slice(1).map((c, i) => ` + ${c} / ((${x}) - 1 + ${i + 1})`).join('')}))`;

export const POLARS_MATH = new Set(['SIN', 'COS', 'TAN', 'ASIN', 'ACOS', 'ATAN', 'COT', 'ACOT', 'SINH', 'COSH', 'TANH',
  'ASINH', 'ACOSH', 'ATANH', 'COTH', 'ACOTH', 'DEGREES', 'RADIANS', 'SQRTPI', 'BITAND', 'BITOR', 'BITXOR', 'UNICHAR', 'YEARFRAC', 'COMBIN', 'COMBINA', 'PERMUT', 'TIMEVALUE', 'BITLSHIFT', 'BITRSHIFT']);

// Polars SQL's way, and DataFusion's (o.ops: & | ^ << >>; o.ref: a regular expression's group
// in a replacement as ${1}).
export function polarsMath(name, [x, y, z], o = {}) {
  const f = name.slice(4), v = d(x);
  switch (f) {
    case 'sin': case 'cos': case 'tan': case 'asin': case 'acos': case 'atan': case 'cot': case 'degrees': case 'radians':
      return `${f.toUpperCase()}(${v})`;
    case 'acot': return `ATAN2(1, ${v})`;
    case 'sinh': return `((EXP(${v}) - EXP(-${v})) / 2)`;
    case 'cosh': return `((EXP(${v}) + EXP(-${v})) / 2)`;
    case 'tanh': return `((EXP(2 * ${v}) - 1) / (EXP(2 * ${v}) + 1))`;
    case 'coth': return `((EXP(2 * ${v}) + 1) / (EXP(2 * ${v}) - 1))`;
    case 'asinh': return `LN(${v} + SQRT(${v} * ${v} + 1))`;
    case 'acosh': return `LN(${v} + SQRT(${v} * ${v} - 1))`;
    case 'atanh': return `(0.5 * LN((1 + ${v}) / (1 - ${v})))`;
    case 'acoth': return `(0.5 * LN((${v} + 1) / (${v} - 1)))`;
    case 'sqrtpi': return `SQRT(PI() * ${v})`;
    case 'unichar': return `CHR(CAST(${x} AS INTEGER))`;
    // A time of day (13:30, 3 PM, 1:30 PM, 0:00:01), or a date and time's, on day zero; a date
    // alone midnight; none where the text is none (24:00) or has a fraction of a second.
    case 'timevalue': {
      const t = `TRIM(CAST(${x} AS TEXT))`;
      const R = "^(?:.*[ T])?([0-9]{1,2})(?::([0-9]{2})(?::([0-9]{2}))?)? ?([AaPp][Mm])?$";
      const g = k => `regexp_replace(${t}, '${R}', '${o.ref ? `$\{${k}}` : `\\${k}`}')`;
      const h = `TRY_CAST(${g(1)} AS INTEGER)`, ap = `UPPER(${g(4)})`;
      const mi = `COALESCE(NULLIF(${g(2)}, ''), '00')`, sec = `COALESCE(NULLIF(${g(3)}, ''), '00')`;
      const hour = `CASE WHEN ${ap} = 'PM' THEN ${h} % 12 + 12 WHEN ${ap} = 'AM' THEN ${h} % 12 ELSE ${h} END`;
      const ok = `regexp_like(${t}, '${R}') AND (${g(2)} <> '' OR ${ap} <> '') AND CASE WHEN ${ap} = '' THEN ${h} < 24 ELSE ${h} BETWEEN 1 AND 12 END
        AND TRY_CAST(${mi} AS INTEGER) < 60 AND TRY_CAST(${sec} AS INTEGER) < 60`;
      const two = v => `CASE WHEN ${v} < 10 THEN '0' ELSE '' END || CAST(${v} AS TEXT)`;
      return `CASE WHEN ${ok} THEN TRY_CAST('1899-12-30 ' || ${two(hour)} || ':' || ${mi} || ':' || ${sec} AS TIMESTAMP)
        WHEN NOT regexp_like(${t}, '[:.]') AND TRY_CAST(${t} AS TIMESTAMP) IS NOT NULL THEN TIMESTAMP '1899-12-30 00:00:00' END`;
    }
    // A number rounded to a whole one (Power BI: BITAND(5.7, 3) is 2).
    case 'bitand': return o.ops ? `(${whole(x)} & ${whole(y)})` : `BIT_AND(${whole(x)}, ${whole(y)})`;
    case 'bitor': return o.ops ? `(${whole(x)} | ${whole(y)})` : `BIT_OR(${whole(x)}, ${whole(y)})`;
    case 'bitxor': return o.ops ? `(${whole(x)} ^ ${whole(y)})` : `XOR(${whole(x)}, ${whole(y)})`;
    // A shift the other way when the count is negative, by its low six bits (BITLSHIFT(1, 64) is
    // 1), in 64 bits, as .NET's shifts (Polars SQL has no << or >>): left, times 2^w, which Polars'
    // whole numbers wrap (BITLSHIFT(1, 63) is the most negative one); right, divided by it, rounded down.
    case 'bitlshift': case 'bitrshift': {
      const n = whole(x), k = whole(y), w = `(ABS(${k}) % 64)`;
      if (o.ops) return `CASE WHEN ${k} ${f === 'bitlshift' ? '>=' : '<'} 0 THEN (${n} << ${w}) ELSE (${n} >> ${w}) END`;
      const p = `CASE ${w} ${Array.from({ length: 64 }, (_, i) => `WHEN ${i} THEN CAST(${i === 63 ? '-9223372036854775808' : 2n ** BigInt(i)} AS BIGINT)`).join(' ')} END`;
      const left = `(${n} * ${p})`;
      const right = `CASE WHEN ${w} = 63 THEN CASE WHEN ${n} < 0 THEN CAST(-1 AS BIGINT) ELSE CAST(0 AS BIGINT) END
        ELSE DIV(${n}, ${p}) - CASE WHEN ${n} % ${p} < 0 THEN 1 ELSE 0 END END`;
      return `CASE WHEN ${k} ${f === 'bitlshift' ? '>=' : '<'} 0 THEN ${left} ELSE ${right} END`;
    }
    case 'yearfrac': return polarsYearfrac([x, y, z], o);
    // COMBIN, COMBINA, PERMUT of whole numbers (rounded), by log-gamma (Lanczos's, tsql-statistical.js);
    // their arguments no answer has: NaN.
    case 'combin': case 'combina': case 'permut': {
      const n = `CAST(${whole(x)} AS DOUBLE PRECISION)`, k = `CAST(${whole(y)} AS DOUBLE PRECISION)`;
      const total = f === 'combina' ? `(${n} + ${k} - 1)` : n;
      const lg = `${lgamma(`${total} + 1`)} - ${lgamma(`${total} - ${k} + 1`)}${f === 'permut' ? '' : ` - ${lgamma(`${k} + 1`)}`}`;
      return `CASE WHEN ${n} < 0 OR ${k} < 0 OR (${k} <> 0 AND ${total} < ${k}) THEN CAST('NaN' AS DOUBLE PRECISION) WHEN ${k} = 0 THEN 1.0
        ELSE ROUND(EXP(${lg}), 0) END`;
    }
  }
  return undefined;
}

// YEARFRAC(start, end, basis) as duckdb-math.js computes it, in Polars SQL's date functions.
export function polarsYearfrac([x, y, z], o = {}) {
  // Days from a to b (DataFusion: no DATEDIFF, a date's days since 1970).
  const between = (a, b) => (o.ops ? `(CAST(CAST(${b} AS DATE) AS BIGINT) - CAST(CAST(${a} AS DATE) AS BIGINT))` : `DATEDIFF('day', ${a}, ${b})`);
  const dt = v => `CAST(CAST(${v} AS DATE) AS TIMESTAMP)`;
  const a = dt(x), b = dt(y);
  const s = `LEAST(${a}, ${b})`, e = `GREATEST(${a}, ${b})`;
  const Y = v => `EXTRACT(YEAR FROM ${v})`, M = v => `EXTRACT(MONTH FROM ${v})`, D = v => `EXTRACT(DAY FROM ${v})`;
  const last = v => `(DATE_TRUNC('month', ${v}) + INTERVAL '1 month' - INTERVAL '1 day')`;
  const isLast = v => `(${D(v)} = ${D(last(v))})`;
  const days = between(s, e);
  const start = `CASE WHEN ${M(s)} = 2 AND ${isLast(s)} THEN 30 ELSE LEAST(30, ${D(s)}) END`;
  const end = `CASE WHEN ${M(e)} = 2 AND ${isLast(e)} AND ${M(s)} = 2 AND ${isLast(s)} THEN 30 WHEN ${start} >= 30 THEN LEAST(30, ${D(e)}) ELSE ${D(e)} END`;
  const base = `((${Y(e)} - ${Y(s)}) * 360 + (${M(e)} - ${M(s)}) * 30)`;
  const leap = v => `(${D(last(`MAKE_DATE(CAST(${Y(v)} AS INTEGER), 2, 1)`))} = 29)`;
  const feb = v => last(`MAKE_DATE(CAST(${Y(v)} AS INTEGER), 2, 1)`);
  const span = between(`MAKE_DATE(CAST(${Y(s)} AS INTEGER), 1, 1)`, `MAKE_DATE(CAST(${Y(e)} AS INTEGER) + 1, 1, 1)`);
  const denom = `CASE WHEN ${e} > ${s} + INTERVAL '1 year' THEN CAST(${span} AS DOUBLE PRECISION) / (${Y(e)} - ${Y(s)} + 1)
    WHEN (${Y(e)} = ${Y(s)} AND ${leap(s)}) OR (${leap(s)} AND ${M(s)} <= 2) OR (${leap(e)} AND ${e} >= ${feb(e)}) THEN 366 ELSE 365 END`;
  const f = v => `CAST(${v} AS DOUBLE PRECISION)`;
  return `CASE WHEN ${x} IS NULL OR ${y} IS NULL THEN NULL ELSE CASE ${z ?? '0'} WHEN 0 THEN ${f(`${base} + ${end} - ${start}`)} / 360
    WHEN 1 THEN ${f(days)} / (${denom}) WHEN 2 THEN ${f(days)} / 360 WHEN 3 THEN ${f(days)} / 365
    WHEN 4 THEN ${f(`${base} + LEAST(30, ${D(e)}) - LEAST(30, ${D(s)})`)} / 360 END END`;
}

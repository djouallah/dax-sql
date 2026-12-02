// DAX's math functions past the common plan, as Polars SQL writes them (its SQL has the circular
// functions, EXP and LN, BIT_AND, BIT_OR and XOR; the hyperbolic ones from EXP and LN).
const d = x => `CAST(${x} AS DOUBLE PRECISION)`;
const whole = x => `CAST(SIGN(${d(x)}) * FLOOR(ABS(${d(x)}) + 0.5) AS BIGINT)`;

export const POLARS_MATH = new Set(['SIN', 'COS', 'TAN', 'ASIN', 'ACOS', 'ATAN', 'COT', 'ACOT', 'SINH', 'COSH', 'TANH',
  'ASINH', 'ACOSH', 'ATANH', 'COTH', 'ACOTH', 'DEGREES', 'RADIANS', 'SQRTPI', 'BITAND', 'BITOR', 'BITXOR', 'UNICHAR', 'YEARFRAC']);

export function polarsMath(name, [x, y, z]) {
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
    // A number rounded to a whole one (Power BI: BITAND(5.7, 3) is 2).
    case 'bitand': return `BIT_AND(${whole(x)}, ${whole(y)})`;
    case 'bitor': return `BIT_OR(${whole(x)}, ${whole(y)})`;
    case 'bitxor': return `XOR(${whole(x)}, ${whole(y)})`;
    case 'yearfrac': return polarsYearfrac([x, y, z]);
  }
  return undefined;
}

// YEARFRAC(start, end, basis) as duckdb-math.js computes it, in Polars SQL's date functions.
export function polarsYearfrac([x, y, z]) {
  const dt = v => `CAST(CAST(${v} AS DATE) AS TIMESTAMP)`;
  const a = dt(x), b = dt(y);
  const s = `LEAST(${a}, ${b})`, e = `GREATEST(${a}, ${b})`;
  const Y = v => `EXTRACT(YEAR FROM ${v})`, M = v => `EXTRACT(MONTH FROM ${v})`, D = v => `EXTRACT(DAY FROM ${v})`;
  const last = v => `(DATE_TRUNC('month', ${v}) + INTERVAL '1 month' - INTERVAL '1 day')`;
  const isLast = v => `(${D(v)} = ${D(last(v))})`;
  const days = `DATEDIFF('day', ${s}, ${e})`;
  const start = `CASE WHEN ${M(s)} = 2 AND ${isLast(s)} THEN 30 ELSE LEAST(30, ${D(s)}) END`;
  const end = `CASE WHEN ${M(e)} = 2 AND ${isLast(e)} AND ${M(s)} = 2 AND ${isLast(s)} THEN 30 WHEN ${start} >= 30 THEN LEAST(30, ${D(e)}) ELSE ${D(e)} END`;
  const base = `((${Y(e)} - ${Y(s)}) * 360 + (${M(e)} - ${M(s)}) * 30)`;
  const leap = v => `(${D(last(`MAKE_DATE(CAST(${Y(v)} AS INTEGER), 2, 1)`))} = 29)`;
  const feb = v => last(`MAKE_DATE(CAST(${Y(v)} AS INTEGER), 2, 1)`);
  const span = `DATEDIFF('day', MAKE_DATE(CAST(${Y(s)} AS INTEGER), 1, 1), MAKE_DATE(CAST(${Y(e)} AS INTEGER) + 1, 1, 1))`;
  const denom = `CASE WHEN ${e} > ${s} + INTERVAL '1 year' THEN CAST(${span} AS DOUBLE PRECISION) / (${Y(e)} - ${Y(s)} + 1)
    WHEN (${Y(e)} = ${Y(s)} AND ${leap(s)}) OR (${leap(s)} AND ${M(s)} <= 2) OR (${leap(e)} AND ${e} >= ${feb(e)}) THEN 366 ELSE 365 END`;
  const f = v => `CAST(${v} AS DOUBLE PRECISION)`;
  return `CASE WHEN ${x} IS NULL OR ${y} IS NULL THEN NULL ELSE CASE ${z ?? '0'} WHEN 0 THEN ${f(`${base} + ${end} - ${start}`)} / 360
    WHEN 1 THEN ${f(days)} / (${denom}) WHEN 2 THEN ${f(days)} / 360 WHEN 3 THEN ${f(days)} / 365
    WHEN 4 THEN ${f(`${base} + LEAST(30, ${D(e)}) - LEAST(30, ${D(s)})`)} / 360 END END`;
}

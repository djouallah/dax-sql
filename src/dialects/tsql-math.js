// DAX's functions past the common plan (dax_*: trigonometry, bits, GCD and LCM, COMBIN,
// TIMEVALUE, NETWORKDAYS, YEARFRAC, HASH), as T-SQL writes them: as duckdb-math.js does with
// what Fabric's SQL endpoint has. `d` is the dialect (d.bind names a value once).

const fl = x => `CAST(${x} AS FLOAT)`;
const big = x => `CAST(ROUND(${fl(x)}, 0) AS BIGINT)`;
const date = x => `CAST(${x} AS DATE)`;
// Monday 1 .. Sunday 7, whatever DATEFIRST is.
const isodow = x => `(DATEDIFF(DAY, CAST('1900-01-01' AS DATE), ${x}) % 7 + 1)`;
const DAY0 = "CAST('1899-12-30' AS DATETIME2(6))";
// No NaN in T-SQL: a value no answer is (the most negative double) stands for one, which
// isnan finds (the plan tests each such function's value for it: passes/standard.js).
export const NAN = '-1.7976931348623157E+308';

// Fabric has no RAND: a number from 0 to just below 1 of a random GUID's checksum.
const RAND = '(CAST(ABS(CAST(CHECKSUM(NEWID()) AS BIGINT)) AS FLOAT) / 2147483649e0)';
// An aggregate over a series of the values given: the series' rows computed first (an
// aggregate takes no column of the series beside an outer one), then aggregated.
export const over = (agg, expr, from, to, where = '') =>
  `(SELECT ${agg}(dax_v) FROM (SELECT ${expr} AS dax_v FROM GENERATE_SERIES(CAST(${from} AS BIGINT), CAST(${to} AS BIGINT))${where ? ` WHERE ${where}` : ''}) AS dax_s)`;
const native = new Set(['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'cot', 'degrees', 'radians']);

export function mathSQL(d, name, a, nodes) {
  const f = name.slice(4), [x, y, z, h] = a;
  const err = text => d.fn('error', [d.str(`DAX: ${text}`)]);
  if (native.has(f)) return `${f.toUpperCase()}(${fl(x)})`;
  switch (f) {
    case 'sinh': case 'cosh': return d.bind([fl(x)], v => `((EXP(${v}) ${f === 'sinh' ? '-' : '+'} EXP(-${v})) / 2)`);
    // tanh of |x| as (1 - e^-2|x|) / (1 + e^-2|x|): no overflow for a large x.
    case 'tanh': return d.bind([fl(x)], v => `(SIGN(${v}) * (1 - EXP(-2 * ABS(${v}))) / (1 + EXP(-2 * ABS(${v}))))`);
    case 'coth': return d.bind([fl(x)], v => `(SIGN(${v}) * (1 + EXP(-2 * ABS(${v}))) / (1 - EXP(-2 * ABS(${v}))))`);
    case 'asinh': return d.bind([fl(x)], v => `(SIGN(${v}) * LOG(ABS(${v}) + SQRT(${v} * ${v} + 1)))`);
    case 'acosh': return d.bind([fl(x)], v => `LOG(${v} + SQRT(${v} * ${v} - 1))`);
    case 'atanh': return d.bind([fl(x)], v => `(0.5 * LOG((1 + ${v}) / (1 - ${v})))`);
    case 'acoth': return d.bind([fl(x)], v => `(0.5 * LOG((${v} + 1) / (${v} - 1)))`);
    case 'acot': return `ATN2(1, ${fl(x)})`;
    case 'sqrtpi': return `SQRT(PI() * ${fl(x)})`;
    case 'rand': return RAND;
    case 'randbetween': return d.bind([x, y], (x, y) => `CAST(FLOOR(${RAND} * (${y} - ${x} + 1)) + ${x} AS BIGINT)`);
    case 'unichar': return `NCHAR(CAST(${x} AS INT))`;
    case 'gcd': case 'lcm': return gcdLcm(d, f, x, y);
    case 'bitand': return `(${big(x)} & ${big(y)})`;
    case 'bitor': return `(${big(x)} | ${big(y)})`;
    case 'bitxor': return `(${big(x)} ^ ${big(y)})`;
    // A shift the other way when the count is negative, by its low six bits (BITLSHIFT(1, 64) is
    // 1), in 64 bits (BITLSHIFT(1, 63) is the most negative number), as .NET's shifts.
    case 'bitlshift': case 'bitrshift': return d.bind([big(x), big(y)], (n, k) => {
      const w = `(ABS(${k}) % 64)`;
      return `CASE WHEN ${k} ${f === 'bitlshift' ? '>=' : '<'} 0 THEN ${left(d, n, w)} ELSE ${right(d, n, w)} END`;
    });
    // COMBIN, COMBINA, PERMUT of whole numbers (rounded): the product of k factors, each n - k + i
    // over i (PERMUT: not over i), to a whole number. Their arguments no answer has: NaN.
    case 'combin': case 'combina': case 'permut': return d.bind([big(x), big(y)], (n, k) => {
      const total = f === 'combina' ? `(${n} + ${k} - 1)` : n;
      const factor = `LOG(${fl(`${total} - ${k} + value`)})${f === 'permut' ? '' : ` - LOG(${fl('value')})`}`;
      return `CASE WHEN ${n} < 0 OR ${k} < 0 OR (${k} <> 0 AND ${total} < ${k}) THEN ${NAN} WHEN ${k} = 0 THEN 1e0
        ELSE ROUND(EXP(${over('SUM', factor, 1, k)}), 0) END`;
    });
    // A time of day (13:30, 3 PM, 1:30 PM, 0:00:01), or a date and time's, on day zero; none where
    // the text is none (24:00) or has a fraction of a second.
    case 'timevalue': return d.bind([`LTRIM(RTRIM(CAST(${x} AS VARCHAR(8000))))`], t => {
      const time = `TRY_CONVERT(TIME(0), ${t})`;
      return `CASE WHEN ${t} LIKE '%.%' OR ${time} IS NULL THEN NULL
        ELSE DATEADD(SECOND, DATEDIFF(SECOND, CAST('00:00:00' AS TIME(0)), ${time}), ${DAY0}) END`;
    });
    case 'holiday_workday': case 'networkdays': return networkdays(d, f, x, y, z, h, err);
    case 'yearfrac': return yearfrac(d, x, y, z, err);
    // HASH: each value with its type; text as DAX compares it (no case, no trailing spaces).
    case 'hash': return `CAST(SUBSTRING(HASHBYTES('SHA2_256', CONCAT(${a.map((v, i) => {
      const t = nodes[i]?.t ?? 'variant';
      const s = t === 'string' ? `RTRIM(LOWER(${v}))` : t === 'double' || t === 'decimal' ? `CONVERT(VARCHAR(40), ${fl(v)}, 3)`
        : t === 'datetime' || t === 'date' ? `CONVERT(VARCHAR(40), CAST(${v} AS DATETIME2(6)), 126)` : `CAST(${v} AS VARCHAR(8000))`;
      return `${d.str(t)}, CASE WHEN ${v} IS NULL THEN 'n' ELSE 'v' + ${s} END`;
    }).join(", CHAR(31), ")})), 1, 8) AS BIGINT)`;
  }
  return null;
}

// GCD and LCM of two whole numbers of 0 or more: the largest divisor of the smaller that divides
// the larger, of the divisors found up to its square root (each d with m / d). (No loop in
// T-SQL for Euclid's steps; a chain of them, one APPLY each, took Fabric past 30 s to plan.)
function gcdLcm(d, f, x, y) {
  return d.bind([`CAST(${x} AS BIGINT)`, `CAST(${y} AS BIGINT)`], (x, y) => d.bind([`NULLIF(LEAST(${x}, ${y}), 0)`, `GREATEST(${x}, ${y})`], (m, n) => {
    const big = `${m} / value`;
    const found = over('MAX', `CASE WHEN ${n} % (${big}) = 0 THEN ${big} WHEN ${n} % value = 0 THEN value END`, 1, `COALESCE(FLOOR(SQRT(${fl(m)})), 1)`, `${m} % value = 0`);
    const gcd = `CASE WHEN ${m} IS NULL THEN ${n} ELSE ${found} END`;
    return f === 'gcd' ? gcd : `CASE WHEN ${m} IS NULL THEN 0 ELSE ${n} / (${gcd}) * ${m} END`;
  }));
}

// n << w (w 0 to 63) in 64 bits: n as unsigned, its bits that stay times 2^w, signed again.
function left(d, n, w) {
  const D = v => `CAST(${v} AS DECIMAL(38,0))`, two = p => `POWER(${D(2)}, ${p})`;
  return d.bind([`${D(n)} + CASE WHEN ${n} < 0 THEN ${two(64)} ELSE 0 END`, w], (u, w) => d.bind([`(${u} % ${two(`64 - ${w}`)}) * ${two(w)}`],
    r => `CAST(CASE WHEN ${r} >= ${two(63)} THEN ${r} - ${two(64)} ELSE ${r} END AS BIGINT)`));
}
// n >> w (w 0 to 63), arithmetic: the sign kept, rounded down.
function right(d, n, w) {
  return d.bind([w], w => `CASE WHEN ${w} = 63 THEN CASE WHEN ${n} < 0 THEN CAST(-1 AS BIGINT) ELSE CAST(0 AS BIGINT) END
    WHEN ${n} >= 0 THEN ${n} / POWER(CAST(2 AS BIGINT), ${w})
    ELSE -((-(${n} + 1)) / POWER(CAST(2 AS BIGINT), ${w})) - 1 END`);
}

// NETWORKDAYS(start, end[, weekend[, holidays]]): whole weeks, then the days left one by one;
// the holidays counted by the plan (holiday_workday: whether one is a workday between them).
function networkdays(d, f, x, y, z, h, err) {
  const w = z ? `CAST(${z} AS INT)` : '1';
  const work = v => `CASE WHEN ${w} BETWEEN 1 AND 7 THEN CASE WHEN (${isodow(v)} + 8 - ${w}) % 7 NOT IN (0, 6) THEN 1 ELSE 0 END
    WHEN ${w} BETWEEN 11 AND 17 THEN CASE WHEN ${isodow(v)} % 7 <> ${w} - 11 THEN 1 ELSE 0 END ELSE ${err('invalid weekend code')} END`;
  if (f === 'holiday_workday') return d.bind([date(`COALESCE(${x}, CAST('1899-12-30' AS DATE))`), date(`COALESCE(${y}, CAST('1899-12-30' AS DATE))`), date(h)],
    (s, e, hd) => `CASE WHEN ${hd} BETWEEN LEAST(${s}, ${e}) AND GREATEST(${s}, ${e}) AND ${work(hd)} = 1 THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END`);
  return d.bind([date(`COALESCE(${x}, CAST('1899-12-30' AS DATE))`), date(`COALESCE(${y}, CAST('1899-12-30' AS DATE))`)], (s, e) => d.bind([`(ABS(DATEDIFF(DAY, ${s}, ${e})) + 1)`, `LEAST(${s}, ${e})`], (days, lo) => {
    const week = `CASE WHEN ${w} BETWEEN 1 AND 7 THEN 5 WHEN ${w} BETWEEN 11 AND 17 THEN 6 ELSE ${err('invalid weekend code')} END`;
    const rem = `COALESCE(${over('SUM', work(`DATEADD(DAY, value, ${lo})`), 0, 6, `value < ${days} % 7`)}, 0)`;
    return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE CAST(CASE WHEN ${s} > ${e} THEN -1 ELSE 1 END * ((${days} / 7) * ${week} + ${rem} - COALESCE(${h ?? '0'}, 0)) AS BIGINT) END`;
  }));
}

// YEARFRAC(start, end[, basis]): duckdb-math.js's, in T-SQL.
function yearfrac(d, x, y, z, err) {
  return d.bind([date(x), date(y)], (a, b) => d.bind([`LEAST(${a}, ${b})`, `GREATEST(${a}, ${b})`], (s, e) => {
    const days = `${fl(`DATEDIFF(DAY, ${s}, ${e})`)}`;
    const start = `CASE WHEN MONTH(${s}) = 2 AND ${s} = EOMONTH(${s}) THEN 30 ELSE LEAST(30, DAY(${s})) END`;
    const end = `CASE WHEN MONTH(${e}) = 2 AND ${e} = EOMONTH(${e}) AND MONTH(${s}) = 2 AND ${s} = EOMONTH(${s}) THEN 30 WHEN ${start} >= 30 THEN LEAST(30, DAY(${e})) ELSE DAY(${e}) END`;
    const base = `((YEAR(${e}) - YEAR(${s})) * 360 + (MONTH(${e}) - MONTH(${s})) * 30)`;
    const ly = v => `(DAY(EOMONTH(DATEFROMPARTS(YEAR(${v}), 2, 1))) = 29)`;
    const denom = `CASE WHEN ${e} > DATEADD(YEAR, 1, ${s}) THEN ${fl(`DATEDIFF(DAY, DATEFROMPARTS(YEAR(${s}), 1, 1), DATEFROMPARTS(YEAR(${e}) + 1, 1, 1))`)} / (YEAR(${e}) - YEAR(${s}) + 1)
      WHEN (YEAR(${e}) = YEAR(${s}) AND ${ly(s)}) OR (${ly(s)} AND MONTH(${s}) <= 2) OR (${ly(e)} AND ${e} >= EOMONTH(DATEFROMPARTS(YEAR(${e}), 2, 1))) THEN 366 ELSE 365 END`;
    return `CASE WHEN ${a} IS NULL OR ${b} IS NULL THEN NULL ELSE CASE ${z ?? '0'} WHEN 0 THEN ${fl(`${base} + ${end} - ${start}`)} / 360
      WHEN 1 THEN ${days} / (${denom}) WHEN 2 THEN ${days} / 360 WHEN 3 THEN ${days} / 365
      WHEN 4 THEN ${fl(`${base} + LEAST(30, DAY(${e})) - LEAST(30, DAY(${s}))`)} / 360 ELSE ${err('invalid YEARFRAC basis')} END END`;
  }));
}

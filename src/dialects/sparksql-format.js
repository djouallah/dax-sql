// Native FORMAT(number, pattern), FORMAT(date, pattern), and General Number for Spark SQL
// (tested on LakeSail Sail). Uses Spark SQL's printf('%.14e', ...), DECIMAL(38,n), ANSI TRIM,
// 3-arg REGEXP_REPLACE ($1), and Java DateTimeFormatter via DATE_FORMAT.
import { cultureNamed, generalDateOf, dateFormat } from '../format.js';

const q = s => `'${String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
const cat = parts => (parts.length ? (parts.length === 1 ? parts[0] : `CONCAT(${parts.join(', ')})`) : "''");

// Sail 0.8.0's PRINTF('%.14e', 0.0) returns 'NaNe-2147483648' (i32::MIN), which underflows INT32
// subtraction and triggers REPEAT('0', 2^31) in untaken CASE branches. Always guard positive finite inputs.
const safePrintf = m => `CASE WHEN CAST(${m} AS DOUBLE) > 0.0e0 AND CAST(${m} AS DOUBLE) < CAST('Infinity' AS DOUBLE) THEN PRINTF('%.14e', CAST(${m} AS DOUBLE)) ELSE '0.00000000000000e+00' END`;

// General Number for Spark SQL: Power BI / .NET 15-significant-digit formatting.
// Below 1, written out iff leading zeros + significant digits <= 15, else scientific notation
// with >= 2 exponent digits. Guards every branch against eager CASE evaluation.
export function sparkGeneralNumber(x, t) {
  if (t === 'int') return `CAST(${x} AS STRING)`;
  if (t === 'bool') return `CASE ${x} WHEN TRUE THEN 'True' WHEN FALSE THEN 'False' END`;
  const bind = String(x).length > 32;
  const d = bind ? '_fx' : `CAST(${x} AS DOUBLE)`;
  const ad = `ABS(${d})`;
  // Sail's printf('%.14e', x) misformats IEEE subnormals (|x| < 1e-307) and 0.0: scale subnormals
  // by 1e100 before formatting, and substitute 1.0e0 for 0/NULL/NaN/Infinity.
  const isSub = `(${ad} > 0.0e0 AND ${ad} < 1e-300)`;
  const safeAd = `CASE WHEN ${d} IS NOT NULL AND NOT ISNAN(${d}) AND ${ad} > 0.0e0 AND ${ad} < CAST('Infinity' AS DOUBLE) THEN CASE WHEN ${isSub} THEN ${ad} * 1e100 ELSE ${ad} END ELSE 1.0e0 END`;
  const pe = `PRINTF('%.14e', ${safeAd})`;
  const e = `(COALESCE(TRY_CAST(SPLIT_PART(${pe}, 'e', 2) AS BIGINT), 0L) - CASE WHEN ${isSub} THEN 100L ELSE 0L END)`;
  const mant = `TRIM(TRAILING '.' FROM TRIM(TRAILING '0' FROM SPLIT_PART(${pe}, 'e', 1)))`;
  const digs = `REPLACE(${mant}, '.', '')`;
  const k = `LENGTH(${digs})`;
  const sign = `CASE WHEN ${d} < 0.0e0 THEN '-' ELSE '' END`;
  const expStr = `CASE WHEN ABS(${e}) < 10 THEN CONCAT('0', CAST(ABS(${e}) AS STRING)) ELSE CAST(ABS(${e}) AS STRING) END`;
  const sci = `CONCAT(${sign}, ${mant}, 'E', CASE WHEN ${e} < 0 THEN '-' ELSE '+' END, ${expStr})`;
  const sub1 = `CONCAT(${sign}, '0.', REPEAT('0', CAST(LEAST(GREATEST(-(${e}) - 1L, 0L), 15L) AS INT)), ${digs})`;
  const ge1 = `CONCAT(${sign}, CASE WHEN ${k} <= (${e} + 1L) THEN CONCAT(${digs}, REPEAT('0', CAST(LEAST(GREATEST((${e} + 1L) - ${k}, 0L), 15L) AS INT))) ELSE CONCAT(LEFT(${digs}, CAST(LEAST(GREATEST(${e} + 1L, 1L), 15L) AS INT)), '.', SUBSTRING(${digs}, CAST(LEAST(GREATEST(${e} + 2L, 2L), 16L) AS INT))) END)`;
  const out = `CASE WHEN ${d} IS NULL THEN NULL WHEN ISNAN(${d}) THEN 'NaN' WHEN ${ad} = CAST('Infinity' AS DOUBLE) THEN CASE WHEN ${d} < 0.0e0 THEN '-Infinity' ELSE 'Infinity' END WHEN ${d} = 0.0e0 THEN CASE WHEN LEFT(CAST(${d} AS STRING), 1) = '-' THEN '-0' ELSE '0' END WHEN (${e} < 0L AND (${k} - ${e}) > 16L) OR ${e} >= 15L THEN ${sci} WHEN ${e} < 0L THEN ${sub1} ELSE ${ge1} END`;
  return bind ? `TRY_ELEMENT_AT(TRANSFORM(ARRAY(CAST(${x} AS DOUBLE)), _fx -> ${out}), 1)` : out;
}

// m >= 0 rounded to n decimal places as exact DECIMAL text ("1234.50" or "1235").
function decText(m, n) {
  const e = safePrintf(m);
  if (n === 0) return `CAST(CAST(ROUND(TRY_CAST(${e} AS DECIMAL(38,22)), 0) AS BIGINT) AS STRING)`;
  if (n <= 22) return `CAST(CAST(ROUND(TRY_CAST(${e} AS DECIMAL(38,22)), ${n}) AS DECIMAL(38,${n})) AS STRING)`;
  return `CASE WHEN (${m}) < 1.0e0 THEN CAST(CAST(ROUND(TRY_CAST(${e} AS DECIMAL(38,37)), ${n}) AS DECIMAL(38,${n})) AS STRING)
    ELSE CONCAT(CAST(CAST(ROUND(TRY_CAST(${e} AS DECIMAL(38,22)), 22) AS DECIMAL(38,22)) AS STRING), '${'0'.repeat(n - 22)}') END`;
}

// m >= 0 rounded to n places, as text with n decimals ("1234.50").
function digits(m, n, whole) {
  const zeros = n ? `'.${'0'.repeat(n)}'` : null;
  if (whole) return zeros ? `CONCAT(CAST(${m} AS STRING), ${zeros})` : `CAST(${m} AS STRING)`;
  const e = safePrintf(m);
  const bigCore = `CONCAT(REPLACE(SPLIT_PART(${e}, 'e', 1), '.', ''), REPEAT('0', CAST(LEAST(GREATEST(COALESCE(TRY_CAST(SPLIT_PART(${e}, 'e', 2) AS BIGINT), 14L) - 14L, 0L), 320L) AS INT))${zeros ? `, ${zeros}` : ''})`;
  return `CASE WHEN (${m}) < 1e15 THEN ${decText(m, n)} ELSE ${bigCore} END`;
}

const hasDigits = sec => sec.nInt + sec.nFrac + sec.nExp > 0 || sec.point;
const isWhole = (sec, t) => t === 'int' && !sec.scale && !sec.sci;
function scaled(sec, a) {
  const up = 100 ** sec.pct, down = 1000 ** sec.scale;
  if (up === 1 && down === 1) return a;
  return `((${a})${up > 1 ? ` * ${up}` : ''}${down > 1 ? ` / ${down}.0e0` : ''})`;
}

function roundsToZero(sec, a, t) {
  if (!hasDigits(sec)) return 'FALSE';
  if (sec.sci) return `((${a}) = 0)`;
  const m = scaled(sec, a);
  if (isWhole(sec, t)) return `((${m}) = 0)`;
  const e = safePrintf(m);
  const dec = sec.nFrac <= 22 ? 'DECIMAL(38,22)' : 'DECIMAL(38,37)';
  return `((${m}) < 1e15 AND COALESCE(ROUND(TRY_CAST(${e} AS ${dec}), ${sec.nFrac}) = 0, FALSE))`;
}

function assemble(sec, r, e, separators) {
  const n = sec.nFrac;
  const int = n ? `SPLIT_PART(${r}, '.', 1)` : r;
  let d = sec.nZeroInt >= 1 ? int : `CASE WHEN ${int} = '0' THEN '' ELSE ${int} END`;
  if (sec.nZeroInt > 1) d = `CASE WHEN LENGTH(${d}) < ${sec.nZeroInt} THEN LPAD(${d}, ${sec.nZeroInt}, '0') ELSE ${d} END`;
  if (sec.thousands && !sec.interleaved) d = `REVERSE(TRIM(TRAILING ',' FROM REGEXP_REPLACE(REVERSE(${d}), '([0-9]{3})', '$1,')))`;
  if (sec.thousands && separators) d = `REPLACE(${d}, ',', ${q(separators.group)})`;
  let frac = `SPLIT_PART(${r}, '.', 2)`;
  if (n > sec.nZeroFrac) frac = `REGEXP_REPLACE(${frac}, '0{0,${n - sec.nZeroFrac}}$', '')`;
  const parts = [];
  let intDone = false, fracDone = false, expDone = false, i = 0;
  const int0 = () => { if (!intDone) parts.push(d); intDone = true; };
  for (const x of sec.tokens) {
    if (x.t === 'lit') parts.push(q(x.v));
    else if (x.t === 'int' && sec.interleaved) {
      const j = sec.nInt - 1 - i++;
      parts.push(j === sec.nInt - 1 ? `LEFT(${d}, GREATEST(LENGTH(${d}) - ${j}, 0))`
        : `CASE WHEN LENGTH(${d}) > ${j} THEN SUBSTRING(${d}, LENGTH(${d}) - ${j}, 1) ELSE '' END`);
      intDone = true;
    } else if (x.t === 'int') int0();
    else if (x.t === 'point') { int0(); parts.push(q(separators?.decimal ?? '.')); }
    else if (x.t === 'frac') { if (!fracDone) parts.push(frac); fracDone = true; }
    else if (x.t === 'exp') {
      int0();
      parts.push(q(sec.sci.upper ? 'E' : 'e'), `CASE WHEN (${e}) < 0 THEN '-' ELSE '${sec.sci.plus ? '+' : ''}' END`);
    } else if (x.t === 'expd' && !expDone) {
      const ae = `CAST(ABS(${e}) AS STRING)`;
      parts.push(`LPAD(${ae}, GREATEST(LENGTH(${ae}), ${sec.nExp}), '0')`);
      expDone = true;
    }
  }
  return cat(parts);
}

function section(sec, a, t, separators) {
  if (!hasDigits(sec)) return cat(sec.tokens.filter(x => x.t === 'lit').map(x => q(x.v)));
  const m = scaled(sec, a), n = sec.nFrac;
  if (!sec.sci) return assemble(sec, digits(m, n, isWhole(sec, t)), null, separators);
  const k = Math.max(sec.nInt, 1);
  const dec = n <= 22 ? 'DECIMAL(38,22)' : 'DECIMAL(38,37)';
  const e0 = `CASE WHEN _m <= 0.0e0 THEN 0L ELSE CAST(FLOOR(LOG10(CASE WHEN _m > 0.0e0 AND _m < CAST('Infinity' AS DOUBLE) THEN _m ELSE 1.0e0 END)) AS BIGINT) - ${k - 1}L END`;
  const carry = `COALESCE(ROUND(TRY_CAST(${safePrintf('_m / POWER(10.0e0, _e0)')} AS ${dec}), ${n}) >= ${10 ** k}, FALSE)`;
  const e = `(_e0 + CASE WHEN _m > 0.0e0 AND ${carry} THEN 1L ELSE 0L END)`;
  return `TRY_ELEMENT_AT(TRANSFORM(ARRAY(CAST(${m} AS DOUBLE)), _m -> TRY_ELEMENT_AT(TRANSFORM(ARRAY(${e0}), _e0 -> TRY_ELEMENT_AT(TRANSFORM(ARRAY(${e}), _e -> ${assemble(sec, digits('_m / POWER(10.0e0, _e)', n, false), '_e', separators)}), 1)), 1)), 1)`;
}

function zeroLiteral(sec, separators) {
  if (!hasDigits(sec)) return q(sec.tokens.filter(x => x.t === 'lit').map(x => x.v).join(''));
  const d = '0'.repeat(sec.nZeroInt);
  const frac = '0'.repeat(sec.nZeroFrac);
  let out = '', intDone = false, fracDone = false, expDone = false, i = 0;
  for (const x of sec.tokens) {
    if (x.t === 'lit') out += x.v;
    else if (x.t === 'int' && sec.interleaved) {
      const j = sec.nInt - 1 - i++;
      out += j === sec.nInt - 1 ? d.slice(0, Math.max(d.length - j, 0)) : (d.length > j ? d[d.length - 1 - j] : '');
      intDone = true;
    } else if (x.t === 'int') { if (!intDone) out += d; intDone = true; }
    else if (x.t === 'point') { if (!intDone) out += d; intDone = true; out += separators?.decimal ?? '.'; }
    else if (x.t === 'frac') { if (!fracDone) out += frac; fracDone = true; }
    else if (x.t === 'exp') { if (!intDone) out += d; intDone = true; out += (sec.sci.upper ? 'E' : 'e') + (sec.sci.plus ? '+' : ''); }
    else if (x.t === 'expd' && !expDone) { out += '0'.repeat(Math.max(sec.nExp, 1)); expDone = true; }
  }
  return q(out);
}

export function formatNumber(x, spec, t, locale) {
  const cul = cultureNamed(locale), separators = cul && { decimal: cul.decimal, group: cul.group };
  if (spec.general) return separators && separators.decimal !== '.' ? `REPLACE(COALESCE(${sparkGeneralNumber(x, t)}, ''), '.', ${q(separators.decimal)})` : `COALESCE(${sparkGeneralNumber(x, t)}, '')`;
  if (t === 'bool') { x = `CAST(${x} AS BIGINT)`; t = 'int'; }
  if (spec.bool) return `CASE WHEN (${x}) IS NULL THEN '' WHEN (${x}) <> 0 THEN ${q(spec.bool[0])} ELSE ${q(spec.bool[1])} END`;
  const vt = t === 'int' ? 'int' : 'double';
  const raw = vt === 'int' ? `CAST(${x} AS BIGINT)` : `CAST(${x} AS DOUBLE)`;
  const bind = String(x).length > 32;
  const v = bind ? '_fx' : (vt === 'int' ? `(${x})` : `CAST(${x} AS DOUBLE)`);
  const [pos, neg, zero] = spec.sections;
  const z = zeroLiteral(zero ?? pos, separators);
  let out;
  if (!neg) {
    const a = `ABS(${v})`, body = section(pos, a, vt, separators);
    const rz = roundsToZero(pos, a, vt);
    out = `CASE WHEN ${v} IS NULL THEN '' WHEN ${v} = 0 OR ${rz} THEN ${z} ELSE CONCAT(CASE WHEN ${v} < 0 THEN '-' ELSE '' END, ${body}) END`;
  } else {
    const minus = `(-${v})`;
    const negText = `CASE WHEN ${roundsToZero(neg, minus, vt)} THEN ${z} ELSE ${section(neg, minus, vt, separators)} END`;
    const posText = zero ? `CASE WHEN ${roundsToZero(pos, v, vt)} THEN ${z} ELSE ${section(pos, v, vt, separators)} END` : section(pos, v, vt, separators);
    out = `CASE WHEN ${v} IS NULL THEN '' WHEN ${v} > 0 THEN ${posText} WHEN ${v} = 0 THEN ${z} ELSE ${negText} END`;
  }
  return bind ? `TRY_ELEMENT_AT(TRANSFORM(ARRAY(${raw}), _fx -> ${out}), 1)` : out;
}

// --- dates (Java DateTimeFormatter via Spark SQL DATE_FORMAT) ----------------------------

const JAVA_FMT = {
  d: 'd', dd: 'dd', ddd: 'EEE', dddd: 'EEEE', ddddd: 'M/d/yyyy', dddddd: 'EEEE, MMMM d, yyyy',
  m: 'M', mm: 'MM', mmm: 'MMM', mmmm: 'MMMM', y: 'D', yy: 'yy', yyyy: 'yyyy',
  h: 'H', hh: 'HH', h12: 'h', hh12: 'hh', n: 'm', nn: 'mm', min: 'm', mins: 'mm', s: 's', ss: 'ss',
  ttttt: 'h:mm:ss a', 'AM/PM': 'a', AMPM: 'a',
};

const dfmt = (v, f) => `DATE_FORMAT(CAST(${v} AS TIMESTAMP), ${q(f)})`;
// Escape literal characters for Java DateTimeFormatter (quote letters and single quotes).
const javaLit = s => {
  if (!s) return '';
  if (/^[0-9\s:\/.,\-]+$/.test(s)) return s;
  return `'${s.replace(/'/g, "''")}'`;
};

export function sparkGeneralDate(v) {
  return `CASE WHEN CAST(${v} AS DATE) = DATE '1899-12-30' THEN ${dfmt(v, 'h:mm:ss a')}
    WHEN CAST(${v} AS TIMESTAMP) = CAST(CAST(${v} AS DATE) AS TIMESTAMP) THEN ${dfmt(v, 'M/d/yyyy')}
    ELSE ${dfmt(v, 'M/d/yyyy h:mm:ss a')} END`;
}

export function formatDate(x, tokens, locale) {
  const v = `(${x})`;
  return `CASE WHEN ${v} IS NULL THEN '' ELSE ${dateBody(v, tokens, cultureNamed(locale))} END`;
}

function dateBody(v, tokens, cul) {
  const merged = [];
  for (const x of tokens) {
    if (x.t === 'lit' && merged.length && merged.at(-1).t === 'lit') merged.at(-1).v += x.v;
    else merged.push({ ...x });
  }
  const pieces = [];
  const sql = s => pieces.push({ s });
  for (const x of merged) {
    if (x.t === 'lit') pieces.push({ f: javaLit(x.v) });
    else if (cul && x.t === 'c') {
      const g = generalDateOf(cul), date = dateBody(v, g.date, cul), time = dateBody(v, g.time, cul);
      sql(`CASE WHEN CAST(${v} AS DATE) = DATE '1899-12-30' THEN ${time} WHEN CAST(${v} AS TIMESTAMP) = CAST(CAST(${v} AS DATE) AS TIMESTAMP) THEN ${date} ELSE CONCAT(${date}, ' ', ${time}) END`);
    } else if (cul && (x.t === 'ddddd' || x.t === 'dddddd')) sql(dateBody(v, dateFormat(cul.dates[x.t === 'ddddd' ? 'short date' : 'long date']), cul));
    else if (cul?.names === 'intl' && ['ddd', 'dddd', 'mmm', 'mmmm'].includes(x.t)) {
      const day = x.t[0] === 'd', fmt = new Intl.DateTimeFormat(cul.name, { [day ? 'weekday' : 'month']: x.t.length === 4 ? 'long' : 'short', timeZone: 'UTC' });
      const labels = Array.from({ length: day ? 7 : 12 }, (_, i) => q(fmt.format(new Date(Date.UTC(2023, day ? 0 : i, day ? i + 1 : 1)))));
      sql(`ELEMENT_AT(ARRAY(${labels.join(',')}), ${day ? `DAYOFWEEK(${v})` : `MONTH(${v})`})`);
    } else if (JAVA_FMT[x.t]) pieces.push({ f: JAVA_FMT[x.t] });
    else if (x.t === 'w') sql(`CAST(DAYOFWEEK(${v}) AS STRING)`);
    else if (x.t === 'ww') sql(`CAST(CAST(FLOOR((DAYOFYEAR(${v}) - 1 + DAYOFWEEK(MAKE_DATE(YEAR(${v}), 1, 1)) - 1) / 7) AS BIGINT) + 1 AS STRING)`);
    else if (x.t === 'q') sql(`CAST(QUARTER(${v}) AS STRING)`);
    else if (x.t === 'am/pm') sql(`LOWER(${dfmt(v, 'a')})`);
    else if (x.t === 'A/P') sql(`LEFT(${dfmt(v, 'a')}, 1)`);
    else if (x.t === 'a/p') sql(`LOWER(LEFT(${dfmt(v, 'a')}, 1))`);
    else if (x.t === 'c') sql(sparkGeneralDate(v));
    else throw new Error(`FORMAT: date token ${x.t}`);
  }
  const parts = [];
  for (const p of pieces) {
    if (p.f !== undefined && parts.length && parts.at(-1).f !== undefined) parts.at(-1).f += p.f;
    else parts.push({ ...p });
  }
  return cat(parts.map(p => (p.f !== undefined ? dfmt(v, p.f) : p.s)));
}

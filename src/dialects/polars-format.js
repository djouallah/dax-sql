// Native FORMAT(number, pattern) for Polars: avoids passes/text.js's 15-stage cascading
// projection chains (e.g. SQLBI 21 shrinks from 62 KB to ~5 KB).
// Uses Polars's printf('%.14e', ...) + DECIMAL(38,n) half-away-from-zero rounding, guarding every
// CAST / log10 / repeat against eager CASE branch evaluation.
import { cultureNamed } from '../format.js';
import { bindAs } from './arrow-format.js';

const q = s => `'${String(s).replace(/'/g, "''")}'`;
const cat = parts => (parts.length ? (parts.length === 1 ? parts[0] : `(${parts.join(' || ')})`) : "''");

// General Number for Polars: Power BI / .NET 15-significant-digit formatting.
// Below 1, written out iff leading zeros + significant digits <= 15 (e.g. 0.0000123, not 1.23E-05;
// 4.02808988764045E-02, not 0.0402808988764045), else scientific notation with >= 2 exponent digits.
// Guards every branch against Polars's eager CASE evaluation (TRY_CAST, clamped repeat/left/substr).
export function polarsGeneralNumber(x, t) {
  if (t === 'int') return `CAST(${x} AS TEXT)`;
  if (t === 'bool') return `CASE ${x} WHEN TRUE THEN 'True' WHEN FALSE THEN 'False' END`;
  const d = 'dax_gd';
  const ad = `abs(${d})`;
  const pe = 'dax_gp';
  const e = `COALESCE(TRY_CAST(split_part(${pe}, 'e', 2) AS INTEGER), 0)`;
  const mant = `rtrim(rtrim(split_part(${pe}, 'e', 1), '0'), '.')`;
  const digs = `replace(${mant}, '.', '')`;
  const k = `length(${digs})`;
  const sign = `CASE WHEN ${d} < 0 THEN '-' ELSE '' END`;
  const expStr = `CASE WHEN abs(${e}) < 10 THEN '0' || CAST(abs(${e}) AS TEXT) ELSE CAST(abs(${e}) AS TEXT) END`;
  const sci = `(${sign} || ${mant} || 'E' || CASE WHEN ${e} < 0 THEN '-' ELSE '+' END || ${expStr})`;
  const sub1 = `(${sign} || '0.' || repeat('0', LEAST(GREATEST(-(${e}) - 1, 0), 15)) || ${digs})`;
  const ge1 = `(${sign} || CASE WHEN ${k} <= (${e} + 1) THEN ${digs} || repeat('0', LEAST(GREATEST((${e} + 1) - ${k}, 0), 15)) ELSE left(${digs}, LEAST(GREATEST(${e} + 1, 1), 15)) || '.' || substr(${digs}, LEAST(GREATEST(${e} + 2, 2), 16)) END)`;
  const body = `CASE WHEN ${d} IS NULL THEN NULL WHEN (${d} = 'NaN'::float8) THEN 'NaN' WHEN ${ad} = CAST('Infinity' AS DOUBLE PRECISION) THEN CASE WHEN ${d} < 0 THEN '-Infinity' ELSE 'Infinity' END WHEN ${d} = 0 THEN CASE WHEN left(CAST(${d} AS TEXT), 1) = '-' THEN '-0' ELSE '0' END WHEN (${e} < 0 AND (${k} - ${e}) > 16) OR ${e} >= 15 THEN ${sci} WHEN ${e} < 0 THEN ${sub1} ELSE ${ge1} END`;
  return bindAs(d, `CAST(${x} AS DOUBLE PRECISION)`, bindAs(pe, `printf('%.14e', ${ad})`, body));
}

// m >= 0 rounded to n decimal places as exact DECIMAL text ("1234.50" or "1235").
function decText(m, n) {
  const e = `printf('%.14e', CAST(${m} AS DOUBLE PRECISION))`;
  if (n === 0) return `CAST(CAST(round(TRY_CAST(${e} AS DECIMAL(38,22)), 0) AS BIGINT) AS TEXT)`;
  if (n <= 22) return `CAST(CAST(round(TRY_CAST(${e} AS DECIMAL(38,22)), ${n}) AS DECIMAL(38,${n})) AS TEXT)`;
  return `CASE WHEN (${m}) < 1.0 THEN CAST(CAST(round(TRY_CAST(${e} AS DECIMAL(38,37)), ${n}) AS DECIMAL(38,${n})) AS TEXT)
    ELSE CAST(CAST(round(TRY_CAST(${e} AS DECIMAL(38,22)), 22) AS DECIMAL(38,22)) AS TEXT) || '${'0'.repeat(n - 22)}' END`;
}

// m >= 0 rounded to n places, as text with n decimals ("1234.50").
function digits(m, n, whole) {
  const zeros = n ? ` || '.${'0'.repeat(n)}'` : '';
  if (whole) return `(CAST(${m} AS TEXT)${zeros})`;
  const e = `printf('%.14e', CAST(${m} AS DOUBLE PRECISION))`;
  const big = `(replace(split_part(${e}, 'e', 1), '.', '') || repeat('0', GREATEST(COALESCE(TRY_CAST(split_part(${e}, 'e', 2) AS INTEGER), 14) - 14, 0))${zeros})`;
  return `CASE WHEN (${m}) < 1e15 THEN ${decText(m, n)} ELSE ${big} END`;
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
  const e = `printf('%.14e', CAST(${m} AS DOUBLE PRECISION))`;
  const dec = sec.nFrac <= 22 ? 'DECIMAL(38,22)' : 'DECIMAL(38,37)';
  return `((${m}) < 1e15 AND COALESCE(round(TRY_CAST(${e} AS ${dec}), ${sec.nFrac}) = 0, FALSE))`;
}

function assemble(sec, r, e, separators) {
  const n = sec.nFrac;
  const int = n ? `split_part(${r}, '.', 1)` : r;
  let d = sec.nZeroInt >= 1 ? int : `CASE WHEN ${int} = '0' THEN '' ELSE ${int} END`;
  if (sec.nZeroInt > 1) d = `CASE WHEN length(${d}) < ${sec.nZeroInt} THEN lpad(${d}, ${sec.nZeroInt}, '0') ELSE ${d} END`;
  if (sec.thousands && !sec.interleaved) d = `reverse(rtrim(regexp_replace(reverse(${d}), '([0-9]{3})', '\\1,', 'g'), ','))`;
  if (sec.thousands && separators) d = `replace(${d}, ',', ${q(separators.group)})`;
  let frac = `split_part(${r}, '.', 2)`;
  if (n > sec.nZeroFrac) frac = `regexp_replace(${frac}, '0{0,${n - sec.nZeroFrac}}$', '')`;
  const parts = [];
  let intDone = false, fracDone = false, expDone = false, i = 0;
  const int0 = () => { if (!intDone) parts.push(d); intDone = true; };
  for (const x of sec.tokens) {
    if (x.t === 'lit') parts.push(q(x.v));
    else if (x.t === 'int' && sec.interleaved) {
      const j = sec.nInt - 1 - i++;
      parts.push(j === sec.nInt - 1 ? `left(${d}, CAST(GREATEST(length(${d}) - ${j}, 0) AS BIGINT))`
        : `CASE WHEN length(${d}) > ${j} THEN substr(${d}, CAST(length(${d}) - ${j} AS BIGINT), 1) ELSE '' END`);
      intDone = true;
    } else if (x.t === 'int') int0();
    else if (x.t === 'point') { int0(); parts.push(q(separators?.decimal ?? '.')); }
    else if (x.t === 'frac') { if (!fracDone) parts.push(frac); fracDone = true; }
    else if (x.t === 'exp') {
      int0();
      parts.push(q(sec.sci.upper ? 'E' : 'e'), `CASE WHEN (${e}) < 0 THEN '-' ELSE '${sec.sci.plus ? '+' : ''}' END`);
    } else if (x.t === 'expd' && !expDone) {
      const ae = `CAST(abs(${e}) AS TEXT)`;
      parts.push(`lpad(${ae}, CAST(GREATEST(length(${ae}), ${sec.nExp}) AS BIGINT), '0')`);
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
  const e0 = `CASE WHEN (${m}) <= 0 THEN 0 ELSE CAST(floor(log10(CASE WHEN (${m}) > 0 AND (${m}) < CAST('Infinity' AS DOUBLE PRECISION) THEN (${m}) ELSE 1.0e0 END)) AS BIGINT) - ${k - 1} END`;
  const scaled0 = `((${m}) / power(10.0e0, ${e0}))`;
  const dec = n <= 22 ? 'DECIMAL(38,22)' : 'DECIMAL(38,37)';
  const carry = `COALESCE(round(TRY_CAST(printf('%.14e', CAST(${scaled0} AS DOUBLE PRECISION)) AS ${dec}), ${n}) >= ${10 ** k}, FALSE)`;
  const e = `((${e0}) + CASE WHEN (${m}) > 0 AND ${carry} THEN 1 ELSE 0 END)`;
  return assemble(sec, digits(`((${m}) / power(10.0e0, ${e}))`, n, false), e, separators);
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
  if (spec.general) return separators && separators.decimal !== '.' ? `replace(COALESCE(${polarsGeneralNumber(x, t)}, ''), '.', ${q(separators.decimal)})` : `COALESCE(${polarsGeneralNumber(x, t)}, '')`;
  if (t === 'bool') { x = `CAST(${x} AS BIGINT)`; t = 'int'; }
  if (spec.bool) return `CASE WHEN (${x}) IS NULL THEN '' WHEN (${x}) <> 0 THEN ${q(spec.bool[0])} ELSE ${q(spec.bool[1])} END`;
  const vt = t === 'int' ? 'int' : 'double';
  const v = 'dax_fv', bound = body => bindAs(v, vt === 'int' ? x : `CAST(${x} AS DOUBLE PRECISION)`, body);
  const [pos, neg, zero] = spec.sections;
  const z = zeroLiteral(zero ?? pos, separators);
  if (!neg) {
    const a = `abs(${v})`, body = section(pos, a, vt, separators);
    const sign = `CASE WHEN ${v} < 0 THEN '-' ELSE '' END || `;
    const rz = roundsToZero(pos, a, vt);
    return bound(`CASE WHEN ${v} IS NULL THEN '' WHEN ${v} = 0 OR ${rz} THEN ${z} ELSE ${sign}${body} END`);
  }
  const minus = `(-${v})`;
  const negText = `CASE WHEN ${roundsToZero(neg, minus, vt)} THEN ${z} ELSE ${section(neg, minus, vt, separators)} END`;
  const posText = zero ? `CASE WHEN ${roundsToZero(pos, v, vt)} THEN ${z} ELSE ${section(pos, v, vt, separators)} END` : section(pos, v, vt, separators);
  return bound(`CASE WHEN ${v} IS NULL THEN '' WHEN ${v} > 0 THEN ${posText} WHEN ${v} = 0 THEN ${z} ELSE ${negText} END`);
}

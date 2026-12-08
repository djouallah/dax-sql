// Native FORMAT(number, pattern) and FORMAT(date, pattern) for DataFusion: avoids expanding
// passes/text.js's 15-stage cascading projection chain (which triggers exponential push_down_filter
// and ProjectionPushdown blowup on DataFusion).
import { cultureNamed, generalDateOf, dateFormat } from '../format.js';

const q = s => `'${String(s).replace(/'/g, "''")}'`;
const cat = parts => (parts.length ? (parts.length === 1 ? parts[0] : `(${parts.join(' || ')})`) : "''");

// General Number for DataFusion (15 significant digits, no trailing .0; below 1 written out iff
// leading zeros + significant digits <= 15, else scientific notation with 2-digit exponent).
export function dfGeneralNumber(x, t, full = false) {
  if (t === 'int') return `CAST(${x} AS VARCHAR)`;
  if (t === 'bool') return `CASE ${x} WHEN TRUE THEN 'True' WHEN FALSE THEN 'False' END`;
  // DECIMAL(19,4) is always finite, at most 4 decimal places, and < 1e15: one copy of x suffices.
  // For variant text() on large expressions (not explicit FORMAT(..., "")), avoid 22x expansion.
  if (t === 'decimal' || (!full && String(x).length > 80)) return `regexp_replace(CAST(CAST(${x} AS DOUBLE) AS VARCHAR), '\\.0$', '')`;
  const d = `CAST(${x} AS DOUBLE)`;
  const ad = `abs(${d})`;
  const e = `CAST(floor(log10(CASE WHEN ${ad} > 0 AND ${ad} < CAST('Infinity' AS DOUBLE) THEN ${ad} ELSE 1.0 END)) AS INTEGER)`;
  const eh = `CAST(${e} / 2 AS INTEGER)`;
  const mant = `regexp_replace(CAST(round((${ad} / power(10.0, ${eh})) / power(10.0, ${e} - ${eh}), 14) AS VARCHAR), '\\.0$', '')`;
  const digs = `rtrim(replace(${mant}, '.', ''), '0')`;
  const zeros = `(-(${e}) - 1)`;
  const sign = `CASE WHEN ${d} < 0 THEN '-' ELSE '' END`;
  const expStr = `CASE WHEN abs(${e}) < 10 THEN '0' || CAST(abs(${e}) AS VARCHAR) ELSE CAST(abs(${e}) AS VARCHAR) END`;
  const sub1 = `CASE WHEN ${zeros} + length(${digs}) <= 15 THEN (${sign} || '0.' || repeat('0', GREATEST(${zeros}, 0)) || ${digs}) ELSE (${sign} || ${mant} || 'E-' || ${expStr}) END`;
  const ge1 = `regexp_replace(CAST(round(${d}, GREATEST(LEAST(14 - ${e}, 14), 0)) AS VARCHAR), '\\.0$', '')`;
  const sciPos = `(${sign} || ${mant} || 'E+' || ${expStr})`;
  return `CASE WHEN ${d} IS NULL THEN NULL WHEN ${d} = 0 THEN CASE WHEN 1.0 / ${d} < 0 THEN '-0' ELSE '0' END WHEN isnan(${d}) THEN 'NaN' WHEN ${ad} = CAST('Infinity' AS DOUBLE) THEN CASE WHEN ${d} < 0 THEN '-Infinity' ELSE 'Infinity' END WHEN ${e} < 0 THEN ${sub1} WHEN ${e} < 15 THEN ${ge1} ELSE ${sciPos} END`;
}

// m >= 0 rounded to 15 significant digits first (when n > 0), then to n decimal places as DECIMAL.
function decOf(m, n) {
  if (n === 0) return `TRY_CAST(round(CAST(${m} AS DOUBLE), 0) AS BIGINT)`;
  const dec = n <= 22 ? 'DECIMAL(38,22)' : 'DECIMAL(38,37)';
  const e = `CAST(floor(log10(CASE WHEN (${m}) > 0 AND (${m}) < CAST('Infinity' AS DOUBLE) THEN (${m}) ELSE 1.0 END)) AS INTEGER)`;
  const sig = `round(${m}, GREATEST(LEAST(14 - ${e}, 37), 0))`;
  return `round(COALESCE(TRY_CAST(CAST(CAST(${sig} AS DOUBLE) AS VARCHAR) AS ${dec}), TRY_CAST(${sig} AS ${dec})), ${n})`;
}

// m >= 0 rounded to n places, as text with n decimals ("1234.50").
function digits(m, n, whole) {
  const zeros = n ? ` || '.${'0'.repeat(n)}'` : '';
  if (whole) return `(CAST(${m} AS VARCHAR)${zeros})`;
  const fine = n <= 22 ? `CAST(${decOf(m, n)} AS VARCHAR)`
    : `CASE WHEN (${m}) < 1.0 THEN CAST(${decOf(m, n)} AS VARCHAR)
      ELSE CAST(${decOf(m, 22)} AS VARCHAR) || '${'0'.repeat(n - 22)}' END`;
  const e = `CAST(floor(log10(CASE WHEN (${m}) >= 1e15 AND (${m}) < CAST('Infinity' AS DOUBLE) THEN (${m}) ELSE 1e15 END)) AS INTEGER)`;
  const big = `(CAST(CAST(round((${m}) / power(10.0, ${e} - 14), 0) AS BIGINT) AS VARCHAR) || repeat('0', GREATEST(${e} - 14, 0))${zeros})`;
  return `CASE WHEN (${m}) < 1e15 THEN ${fine} ELSE ${big} END`;
}

const hasDigits = sec => sec.nInt + sec.nFrac + sec.nExp > 0 || sec.point;
const isWhole = (sec, t) => t === 'int' && !sec.scale && !sec.sci;
function scaled(sec, a) {
  const up = 100 ** sec.pct, down = 1000 ** sec.scale;
  if (up === 1 && down === 1) return a;
  return `((${a})${up > 1 ? ` * ${up}` : ''}${down > 1 ? ` / ${down}.0` : ''})`;
}

function roundsToZero(sec, a, t) {
  if (!hasDigits(sec)) return 'FALSE';
  if (sec.sci) return `((${a}) = 0)`;
  const m = scaled(sec, a);
  return isWhole(sec, t) ? `((${m}) = 0)` : `((${m}) < ${0.5 * 10 ** -sec.nFrac})`;
}

function assemble(sec, r, e, separators) {
  const n = sec.nFrac;
  const int = n ? `split_part(${r}, '.', 1)` : r;
  let d = sec.nZeroInt >= 1 ? int : `CASE WHEN ${int} = '0' THEN '' ELSE ${int} END`;
  if (sec.nZeroInt > 1) d = `CASE WHEN length(${d}) < ${sec.nZeroInt} THEN lpad(${d}, ${sec.nZeroInt}, '0') ELSE ${d} END`;
  if (sec.thousands && !sec.interleaved) d = `reverse(rtrim(regexp_replace(reverse(${d}), '([0-9]{3})', '$1,', 'g'), ','))`;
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
      parts.push(j === sec.nInt - 1 ? `left(${d}, CAST(greatest(length(${d}) - ${j}, 0) AS INTEGER))`
        : `CASE WHEN length(${d}) > ${j} THEN substr(${d}, CAST(length(${d}) - ${j} AS INTEGER), 1) ELSE '' END`);
      intDone = true;
    } else if (x.t === 'int') int0();
    else if (x.t === 'point') { int0(); parts.push(q(separators?.decimal ?? '.')); }
    else if (x.t === 'frac') { if (!fracDone) parts.push(frac); fracDone = true; }
    else if (x.t === 'exp') {
      int0();
      parts.push(q(sec.sci.upper ? 'E' : 'e'), `CASE WHEN (${e}) < 0 THEN '-' ELSE '${sec.sci.plus ? '+' : ''}' END`);
    } else if (x.t === 'expd' && !expDone) {
      const ae = `CAST(abs(${e}) AS VARCHAR)`;
      parts.push(`lpad(${ae}, CAST(greatest(length(${ae}), ${sec.nExp}) AS INTEGER), '0')`);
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
  const e0 = `CASE WHEN (${m}) <= 0 THEN 0 ELSE CAST(floor(log10(CASE WHEN (${m}) > 0 THEN (${m}) ELSE 1.0 END)) AS INTEGER) - ${k - 1} END`;
  const e = `((${e0}) + CASE WHEN (${m}) > 0 AND round((${m}) / power(10.0, ${e0}), ${n}) >= ${10 ** k} THEN 1 ELSE 0 END)`;
  return assemble(sec, digits(`(${m}) / power(10.0, ${e})`, n, false), e, separators);
}

// Format the constant 0 in JS at compile time (avoids emitting 2x full digits/assemble SQL for zero).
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
  if (spec.general) return separators && separators.decimal !== '.' ? `replace(COALESCE(${dfGeneralNumber(x, t, true)}, ''), '.', ${q(separators.decimal)})` : `COALESCE(${dfGeneralNumber(x, t, true)}, '')`;
  if (t === 'bool') { x = `CAST(${x} AS INTEGER)`; t = 'int'; }
  if (spec.bool) return `CASE WHEN (${x}) IS NULL THEN '' WHEN (${x}) <> 0 THEN ${q(spec.bool[0])} ELSE ${q(spec.bool[1])} END`;
  const vt = t === 'int' ? 'int' : 'double';
  const v = vt === 'int' ? `(${x})` : `CAST(${x} AS DOUBLE)`;
  const [pos, neg, zero] = spec.sections;
  const z = zeroLiteral(zero ?? pos, separators);
  if (!neg) {
    // Positive and negative share one section(pos, abs(v)): halves SQL size for standard formats.
    const a = `abs(${v})`, body = section(pos, a, vt, separators);
    const sign = `CASE WHEN ${v} < 0 THEN '-' ELSE '' END || `;
    const rz = roundsToZero(pos, a, vt);
    return `CASE WHEN ${v} IS NULL THEN '' WHEN ${v} = 0 OR ${rz} THEN ${z} ELSE ${sign}${body} END`;
  }
  const minus = `(-${v})`;
  const negText = `CASE WHEN ${roundsToZero(neg, minus, vt)} THEN ${z} ELSE ${section(neg, minus, vt, separators)} END`;
  const posText = zero ? `CASE WHEN ${roundsToZero(pos, v, vt)} THEN ${z} ELSE ${section(pos, v, vt, separators)} END` : section(pos, v, vt, separators);
  return `CASE WHEN ${v} IS NULL THEN '' WHEN ${v} > 0 THEN ${posText} WHEN ${v} = 0 THEN ${z} ELSE ${negText} END`;
}

// --- dates -------------------------------------------------------------------------------

const STRFTIME = {
  d: '%-d', dd: '%d', ddd: '%a', dddd: '%A', ddddd: '%-m/%-d/%Y', dddddd: '%A, %B %-d, %Y',
  m: '%-m', mm: '%m', mmm: '%b', mmmm: '%B', y: '%-j', yy: '%y', yyyy: '%Y',
  h: '%-H', hh: '%H', h12: '%-I', hh12: '%I', n: '%-M', nn: '%M', min: '%-M', mins: '%M', s: '%-S', ss: '%S',
  ttttt: '%-I:%M:%S %p', 'AM/PM': '%p', AMPM: '%p',
};

const toChar = (v, f) => `to_char(CAST(${v} AS TIMESTAMP), ${q(f)})`;
const part = (f, v) => `CAST(date_part('${f}', ${v}) AS INTEGER)`;

function generalDate(v) {
  return `CASE WHEN CAST(${v} AS DATE) = DATE '1899-12-30' THEN ${toChar(v, '%-I:%M:%S %p')}
    WHEN CAST(${v} AS TIMESTAMP) = CAST(CAST(${v} AS DATE) AS TIMESTAMP) THEN ${toChar(v, '%-m/%-d/%Y')}
    ELSE ${toChar(v, '%-m/%-d/%Y %-I:%M:%S %p')} END`;
}

export function formatDate(x, tokens, locale) {
  const v = `(${x})`;
  return `CASE WHEN ${v} IS NULL THEN '' ELSE ${dateBody(v, tokens, cultureNamed(locale))} END`;
}

function dateBody(v, tokens, cul) {
  const pieces = [];
  const sql = s => pieces.push({ s });
  for (const x of tokens) {
    if (x.t === 'lit') pieces.push({ f: x.v.replace(/%/g, '%%') });
    else if (cul && x.t === 'c') {
      const g = generalDateOf(cul), date = dateBody(v, g.date, cul), time = dateBody(v, g.time, cul);
      sql(`CASE WHEN CAST(${v} AS DATE) = DATE '1899-12-30' THEN ${time} WHEN CAST(${v} AS TIMESTAMP) = CAST(CAST(${v} AS DATE) AS TIMESTAMP) THEN ${date} ELSE ${date} || ' ' || ${time} END`);
    } else if (cul && (x.t === 'ddddd' || x.t === 'dddddd')) sql(dateBody(v, dateFormat(cul.dates[x.t === 'ddddd' ? 'short date' : 'long date']), cul));
    else if (cul?.names === 'intl' && ['ddd', 'dddd', 'mmm', 'mmmm'].includes(x.t)) {
      const day = x.t[0] === 'd', fmt = new Intl.DateTimeFormat(cul.name, { [day ? 'weekday' : 'month']: x.t.length === 4 ? 'long' : 'short', timeZone: 'UTC' });
      const labels = Array.from({ length: day ? 7 : 12 }, (_, i) => q(fmt.format(new Date(Date.UTC(2023, day ? 0 : i, day ? i + 1 : 1)))));
      sql(`array_element(ARRAY[${labels.join(',')}], ${day ? `${part('dow', v)}+1` : part('month', v)})`);
    } else if (STRFTIME[x.t]) pieces.push({ f: STRFTIME[x.t] });
    else if (x.t === 'w') sql(`CAST(${part('dow', v)} + 1 AS VARCHAR)`);
    else if (x.t === 'ww') sql(`CAST(CAST(floor((${part('doy', v)} - 1 + ${part('dow', `make_date(${part('year', v)}, 1, 1)`)}) / 7) AS BIGINT) + 1 AS VARCHAR)`);
    else if (x.t === 'q') sql(`CAST(${part('quarter', v)} AS VARCHAR)`);
    else if (x.t === 'am/pm') sql(`lower(${toChar(v, '%p')})`);
    else if (x.t === 'A/P') sql(`left(${toChar(v, '%p')}, 1)`);
    else if (x.t === 'a/p') sql(`lower(left(${toChar(v, '%p')}, 1))`);
    else if (x.t === 'c') sql(generalDate(v));
    else throw new Error(`FORMAT: date token ${x.t}`);
  }
  const parts = [];
  for (const p of pieces) {
    if (p.f !== undefined && parts.length && parts.at(-1).f !== undefined) parts.at(-1).f += p.f;
    else parts.push({ ...p });
  }
  return cat(parts.map(p => (p.f !== undefined ? toChar(v, p.f) : p.s)));
}

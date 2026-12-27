// A number or a date as DAX writes it by default (General Number, General Date), for Polars and
// DataFusion (arrow.js). FORMAT by a pattern is the plan's (passes/text.js), not written here.
//
// A value is bound once (bind: a subquery's row the body reads); one that aggregates or windows
// the rows around it is written in place instead, as a subquery's own COUNT(*) would count its
// one row (sqlAggregates).

// SQL's text with each of `name` replaced by (value) where value aggregates, else a row of it.
export function bindAs(name, value, body) {
  if (sqlAggregates(value)) return body.replace(new RegExp(`\\b${name}\\b`, 'g'), `(${value})`);
  return `(SELECT ${body} FROM (SELECT ${value} AS ${name}) AS ${name}_b)`;
}
const bind = bindAs;

// Whether SQL aggregates or windows the rows of the query it is in: outside its subqueries.
const AGG = /\b(?:SUM|COUNT|MIN|MAX|AVG|STRING_AGG|ARRAY_AGG|STDDEV_SAMP|STDDEV_POP|VAR_SAMP|VAR_POP|PERCENTILE_CONT|PERCENTILE_DISC|BOOL_OR|BOOL_AND|EVERY|GROUPING)\s*\(|\bOVER\s*\(/i;
export function sqlAggregates(sql) {
  let out = '', depth = 0;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const end = sql.indexOf(c, i + 1);
      if (end < 0) break;
      i = end;
    } else if (depth) {
      if (c === '(') depth++;
      else if (c === ')') depth--;
    } else if (c === '(' && /^\(\s*SELECT\b/i.test(sql.slice(i, i + 12))) depth = 1;
    else out += c;
  }
  return AGG.test(out);
}

// m (>= 0, or any number) to 15 significant digits in scientific notation, as DuckDB's
// printf('%.14e'): 1.23450000000000e+03.
export const e14 = m => `trim(to_char(CAST(${m} AS DOUBLE PRECISION), '9.99999999999999EEEE'))`;
// The same digits for Polars, which has no to_char of a number: its printf, as DuckDB's (Polars
// 2.2, pola-rs/polars#30835; the same text for zero, negatives, subnormals and NULL).
const e14Polars = x => `printf('%.14e', CAST(${x} AS DOUBLE PRECISION))`;

// --- numbers ---------------------------------------------------------------------------

// A value as DAX's General Number writes it (15 significant digits, 1E+20 beyond them): C's
// %.15g, upper case. For Polars (polars: true): its digits as e14Polars writes them, and its
// trailing zeros trimmed as text (Polars has no trim_scale: the 15 digits as DECIMAL(38,18),
// exactly, as the exponents -4 to 14 need).
export function generalNumber(x, t, polars = false) {
  if (t === 'int') return `CAST(${x} AS TEXT)`;
  if (t === 'bool') return `CASE ${x} WHEN TRUE THEN 'True' WHEN FALSE THEN 'False' END`;
  const ex = `CAST(split_part(dax_ge, 'e', 2) AS INTEGER)`;
  const sci = `rtrim(rtrim(split_part(dax_ge, 'e', 1), '0'), '.') || 'E' || CASE WHEN ${ex} < 0 THEN '-' ELSE '+' END || lpad(CAST(abs(${ex}) AS TEXT), 2, '0')`;
  // (Polars computes a CASE's branches no row takes too: the cast sees only exponents -4 to 14.)
  const plain = polars ? `rtrim(rtrim(CAST(CAST(CASE WHEN ${ex} BETWEEN -4 AND 14 THEN dax_ge END AS DECIMAL(38,18)) AS TEXT), '0'), '.')` : `CAST(trim_scale(CAST(dax_ge AS NUMERIC)) AS TEXT)`;
  // For Polars the digits written where they are read, not bound in a derived table: in a scalar
  // subquery, a function call over an outer column inside a derived table finds no column
  // (SELECT (SELECT g FROM (SELECT abs(a) AS g) AS b) FROM t; pola-rs/polars#31372, fixed past polars.ref; CONCATENATEX
  // of numbers, fuzz3-0136).
  return (polars ? (n, v, body) => body.replaceAll(n, `(${v})`) : bind)('dax_ge', (polars ? e14Polars : e14)(x), `CASE WHEN dax_ge IS NULL THEN NULL WHEN ${ex} < -4 OR ${ex} >= 15 THEN ${sci}
    ELSE ${plain} END`);
}

// --- dates -------------------------------------------------------------------------------

// A date as DAX writes it by default: the date, with the time when it is not midnight.
export function generalDate(v) {
  return `CASE WHEN CAST(${v} AS DATE) = DATE '1899-12-30' THEN to_char(${v}, 'FMHH12:MI:SS AM')
    WHEN CAST(${v} AS TIMESTAMP) = CAST(CAST(${v} AS DATE) AS TIMESTAMP) THEN to_char(${v}, 'FMMM/FMDD/YYYY')
    ELSE to_char(${v}, 'FMMM/FMDD/YYYY FMHH12:MI:SS AM') END`;
}

// A date's serial number (days since 1899-12-30), for a number pattern; and back.
export const dateSerial = x => `(EXTRACT(EPOCH FROM CAST(${x} AS TIMESTAMP)) / 86400 + 25569)`;
export const serialDate = x => `(TIMESTAMP '1899-12-30' + CAST(round(CAST(${x} AS NUMERIC) * 86400000000) AS BIGINT) * INTERVAL '1 microsecond')`;

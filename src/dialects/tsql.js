// T-SQL, as the Microsoft Fabric SQL analytics endpoint and Warehouse run it (tested there): no
// boolean type, no NULLS FIRST/LAST, no FILTER on an aggregate, no LIMIT, no LATERAL (APPLY), no
// recursive CTE, and no aggregate over a subquery; but QUALIFY, ||, double-quoted names, MEDIAN,
// PERCENTILE_CONT as an aggregate and FORMAT, which SQL Server lacks in part.
import { Dialect, wrapCurrency, wrapResult } from './base.js';
import { unsupported, semantic } from '../errors.js';
import { formatNumber, formatDate } from './tsql-format.js';
import { financialSQL } from './tsql-financial.js';
import { mathSQL, NAN, over } from './tsql-math.js';
import { statisticalSQL, liftStatistical } from './tsql-statistical.js';
import { prepareTsql } from './tsql-double.js';

const safePow = (base, exp) => {
  const b = `CAST(${base} AS FLOAT)`, lg = `(${exp}) * LOG(CASE WHEN (${b}) > 0.0 THEN ${b} ELSE 1.0 END)`;
  return `CASE WHEN (${b}) <= 0.0 THEN 0.0 WHEN ${lg} > 700.0 THEN 1e300 WHEN ${lg} < -700.0 THEN 0.0 ELSE POWER(${b}, ${exp}) END`;
};

function liftTsqlXirr(args, src, rid, alias, addCte) {
  const [flows, rate, alt] = args;
  const fail = alt === undefined ? NAN : `CAST(${alt} AS FLOAT)`;
  const s0 = alias('x'), fl = alias('x'), f1 = alias('x'), fjb = alias('x'), b0 = alias('x'), res = alias('x');
  addCte({ name: s0, sql: `SELECT ${rid}, CAST(${rate} AS FLOAT) AS rr, ${fail} AS fail, CASE WHEN ${flows} IS NOT NULL THEN CONCAT('[', ${flows}, ']') END AS flows FROM ${src}` });
  addCte({ name: fl, sql: `SELECT u.${rid}, u.rr, u.amount, CAST(DATEDIFF(DAY, m.first_dt, u.dt) AS FLOAT) / 365.0 AS yrs, CASE WHEN u.dt = m.first_dt THEN 1 ELSE 0 END AS is_first FROM (SELECT s.${rid}, s.rr, f.amount, f.dt FROM ${s0} AS s CROSS APPLY OPENJSON(s.flows) WITH (amount FLOAT, dt DATE) AS f WHERE s.flows IS NOT NULL AND f.amount IS NOT NULL AND f.dt IS NOT NULL) AS u JOIN (SELECT s.${rid}, MIN(f.dt) AS first_dt FROM ${s0} AS s CROSS APPLY OPENJSON(s.flows) WITH (amount FLOAT, dt DATE) AS f WHERE s.flows IS NOT NULL AND f.amount IS NOT NULL AND f.dt IS NOT NULL GROUP BY s.${rid}) AS m ON u.${rid} = m.${rid}` });
  addCte({ name: f1, sql: `SELECT ${rid}, 1.0 + MAX(rr) AS v0, ABS(SUM(CASE WHEN is_first = 1 THEN amount ELSE 0.0 END)) AS s0, CASE WHEN SUM(amount * ${safePow('1.0 + rr', '-yrs')}) >= 0.0 THEN 1 ELSE 0 END AS up FROM ${fl} GROUP BY ${rid} HAVING MAX(rr) > -1.0 AND MIN(amount) < 0.0 AND MAX(amount) > 0.0` });
  addCte({ name: fjb, sql: `SELECT ${rid}, MIN(j) AS jb FROM (SELECT a.${rid}, CAST(gs.value AS INT) AS j, a.up, SUM(b.amount * ${safePow('CASE WHEN a.up = 1 THEN a.v0 * POWER(CAST(2.0 AS FLOAT), CAST(gs.value AS FLOAT)) ELSE a.v0 / POWER(CAST(2.0 AS FLOAT), CAST(gs.value AS FLOAT)) END', '-b.yrs')}) AS fv FROM ${f1} AS a JOIN ${fl} AS b ON a.${rid} = b.${rid} CROSS JOIN GENERATE_SERIES(CAST(1 AS BIGINT), CAST(63 AS BIGINT)) AS gs WHERE a.up = 1 OR gs.value <= 20 GROUP BY a.${rid}, gs.value, a.up) AS s WHERE (up = 1 AND fv < 0.0) OR (up = 0 AND fv >= 0.0) GROUP BY ${rid}` });
  addCte({ name: b0, sql: `SELECT a.${rid}, a.up, a.s0, CASE WHEN a.up = 1 THEN a.v0 * POWER(CAST(2.0 AS FLOAT), b.jb - 1) ELSE a.v0 / POWER(CAST(2.0 AS FLOAT), b.jb) END AS lo, CASE WHEN a.up = 1 THEN a.v0 * POWER(CAST(2.0 AS FLOAT), b.jb) ELSE a.v0 / POWER(CAST(2.0 AS FLOAT), b.jb - 1) END AS hi, CAST(0 AS INT) AS done FROM ${f1} AS a JOIN ${fjb} AS b ON a.${rid} = b.${rid}` });
  let prev = b0;
  for (let i = 0; i < 4; i++) {
    const g = alias('x'), next = alias('x');
    addCte({ name: g, sql: `SELECT p.${rid}, MAX(p.up) AS up, MAX(p.s0) AS s0, MAX(p.lo) AS lo, MAX(p.hi) AS hi, MAX(p.done) AS done, COALESCE(MAX(CASE WHEN p.done = 0 AND p.fv >= 0.0 THEN p.k END), 0) AS ks FROM (SELECT a.${rid}, a.up, a.s0, a.lo, a.hi, a.done, CAST(gs.value AS INT) AS k, SUM(CASE WHEN a.done = 0 THEN b.amount * ${safePow('a.lo + CAST(gs.value AS FLOAT) * (a.hi - a.lo) / 512.0', '-b.yrs')} END) AS fv FROM ${prev} AS a JOIN ${fl} AS b ON a.${rid} = b.${rid} CROSS JOIN GENERATE_SERIES(CAST(0 AS BIGINT), CAST(511 AS BIGINT)) AS gs WHERE a.done = 0 OR gs.value = 0 GROUP BY a.${rid}, a.up, a.s0, a.lo, a.hi, a.done, gs.value) AS p GROUP BY p.${rid}` });
    addCte({ name: next, sql: `SELECT u.${rid}, MAX(u.up) AS up, MAX(u.s0) AS s0, CASE WHEN MAX(u.done) = 1 THEN MAX(u.lo) ELSE MAX(u.lo) + CAST((MAX(u.ks) / POWER(2, 9 - COALESCE(MIN(u.hit), 9))) * POWER(2, 9 - COALESCE(MIN(u.hit), 9)) AS FLOAT) * (MAX(u.hi) - MAX(u.lo)) / 512.0 END AS lo, CASE WHEN MAX(u.done) = 1 THEN MAX(u.hi) ELSE MAX(u.lo) + CAST((MAX(u.ks) / POWER(2, 9 - COALESCE(MIN(u.hit), 9))) * POWER(2, 9 - COALESCE(MIN(u.hit), 9)) + POWER(2, 9 - COALESCE(MIN(u.hit), 9)) AS FLOAT) * (MAX(u.hi) - MAX(u.lo)) / 512.0 END AS hi, CASE WHEN MAX(u.done) = 1 OR MIN(u.hit) IS NOT NULL THEN 1 ELSE 0 END AS done FROM (SELECT p.${rid}, p.up, p.s0, p.lo, p.hi, p.done, p.ks, CASE WHEN p.done = 0 AND (CAST(POWER(2, 9 - CAST(sv.value AS INT)) AS FLOAT) * (p.hi - p.lo) / 512.0) < 1e-8 * GREATEST(1.0, p.lo + CAST((p.ks / POWER(2, 9 - CAST(sv.value AS INT))) * POWER(2, 9 - CAST(sv.value AS INT)) AS FLOAT) * (p.hi - p.lo) / 512.0) AND ABS(SUM(CASE WHEN p.done = 0 THEN b.amount * ${safePow('p.lo + CAST((p.ks / POWER(2, 9 - CAST(sv.value AS INT))) * POWER(2, 9 - CAST(sv.value AS INT)) AS FLOAT) * (p.hi - p.lo) / 512.0', '-b.yrs')} END)) < 1e-8 * p.s0 THEN CAST(sv.value AS INT) END AS hit FROM ${g} AS p JOIN ${fl} AS b ON p.${rid} = b.${rid} CROSS JOIN GENERATE_SERIES(CAST(1 AS BIGINT), CAST(9 AS BIGINT)) AS sv WHERE p.done = 0 OR sv.value = 1 GROUP BY p.${rid}, p.up, p.s0, p.lo, p.hi, p.done, p.ks, sv.value) AS u GROUP BY u.${rid}` });
    prev = next;
  }
  addCte({ name: res, sql: `SELECT a.${rid}, CAST(CASE WHEN b.${rid} IS NOT NULL THEN (CASE WHEN b.up = 1 THEN b.hi ELSE b.lo END) - 1.0 ELSE a.fail END AS FLOAT) AS val FROM ${s0} AS a LEFT JOIN ${prev} AS b ON a.${rid} = b.${rid}` });
  return { cte: res, col: 'val', recursive: false };
}

const UNIT_SQL = { day: 'DAY', week: 'WEEK', month: 'MONTH', quarter: 'QUARTER', year: 'YEAR', hour: 'HOUR', minute: 'MINUTE', second: 'SECOND' };
// Text compared exactly whatever the database's collation (EXACT, FIND, SUBSTITUTE).
const BIN = 'Latin1_General_100_BIN2_UTF8';
const CI = 'Latin1_General_100_CI_AS_KS_WS_SC_UTF8';
// A length: as it is when a constant of 0 or more, else GREATEST(length, 0).
const atLeast0 = n => (/^\d+$/.test(String(n).trim()) ? n : `GREATEST(${n}, 0)`);
const DAY0 = "CAST('1899-12-30' AS DATETIME2(6))";

// A whole number of `v`, rounded as DuckDB casts a number to INTEGER.
const int = v => `CAST(ROUND(${v}, 0) AS INT)`;
// Monday 1 .. Sunday 7, and Sunday 0 .. Saturday 6, whatever DATEFIRST is.
const isodow = x => `(DATEDIFF(DAY, CAST('1900-01-01' AS DATE), ${x}) % 7 + 1)`;
const dow = x => `(DATEDIFF(DAY, CAST('1899-12-31' AS DATE), ${x}) % 7)`;
const fl = x => `CAST(${x} AS FLOAT)`;
// A value to 15 significant digits.
const g15 = v => `CAST(FORMAT(CAST(${v} AS FLOAT), 'G15') AS FLOAT)`;

export class TSqlDialect extends Dialect {
  prepareSql = prepareTsql;
  name = 'tsql';
  variantType = true;
  boolValues = false;
  // Functions written as a BIT value, not a condition (fn): a condition where one is asked for.
  valueFns = new Set(['exact']);
  // One order of STRING_AGG ... WITHIN GROUP in a SELECT (plan-sql: aggregate).
  oneAggOrder = true;
  // The plan's functions defined as standard ones that T-SQL writes with its own: FORMAT (the
  // definition, many values each read several times, is past Fabric's expression limit, which
  // merges the projections that read each once).
  nativeFns = new Set(['format_number', 'format_date', 'dax_format_number', 'dax_format_date', 'unicode', 'exact', 'general_number', 'replace_nth', 'parse_number', 'parse_datetime', 'checked_currency', 'currency_from_ticks']);
  liftCalls = new Set(['dax_norm_inv', 'dax_norm_s_inv', 'dax_confidence_norm', 'dax_t_inv', 'dax_t_inv_2t', 'dax_chisq_inv', 'dax_chisq_inv_rt', 'dax_beta_inv', 'dax_confidence_t', 'dax_xirr', 'parse_number']);
  liftExpr(name, args, nodes) {
    return name === 'parse_number' ? `CAST(${this.fn(name, args, nodes)} AS FLOAT)` : null;
  }
  _localStat = new Map();
  liftCall(name, args, src, rid, alias, addCte) {
    if (name === 'dax_xirr') return liftTsqlXirr(args, src, rid, alias, addCte);
    const res = liftStatistical(name, args, src, rid, alias, addCte);
    if (res.local) this._localStat.set(res.cte, res.local);
    return res;
  }
  subqueryInCase = false;
  subqueryInAggregate = false;
  padSpace = s => `(${s} + '.')`;
  // Text equal: the same and as long (T-SQL's = pads the shorter with spaces: 'a ' = 'a', where
  // Power BI's 'a ' is no 'a'); a blank unknown, as in =. Against '', DATALENGTH(x) = 0 is exact
  // (0 bytes iff '', FALSE for spaces, NULL iff NULL) and evaluates x once instead of twice.
  // (Their characters counted, trailing spaces too: LEN of each with a character after it; a
  // constant with letters past ASCII is NVARCHAR, whose bytes are not the column's.)
  sameText = (a, b) => {
    if (b === "''") return `(DATALENGTH(${a}) = 0)`;
    if (a === "''") return `(DATALENGTH(${b}) = 0)`;
    const k = this.asciiKey(a, b, false) ?? this.asciiKey(b, a, false);
    if (k) return k;
    return `(${a} = ${b} AND LEN(${a} + '.') = LEN(${b} + '.'))`;
  };
  // T-SQL pads both sides for ordering too. Break collation ties by trailing spaces only:
  // LEN omits them, so appending a dot adds their count plus one.
  compareText(a, b, op) {
    const spaces = s => `(LEN(${s} + '.') - LEN(${s}))`;
    return `(${a} ${op[0]} ${b} OR (${a} = ${b} AND ${spaces(a)} ${op} ${spaces(b)}))`;
  }

  // Text in Power BI's order: case aside, hyphens and apostrophes aside first (a word sort), as
  // the endpoint's Windows collation sorts it; its MIN and MAX too.
  // Text grouped as Power BI compares it (DISTINCT and GROUP BY of text a query makes: plan-sql),
  // and a group's first spelling: the least of each one's number (19 digits) before it.
  foldText(sql) { return `TRANSLATE(CAST(${sql} AS VARCHAR(MAX)) COLLATE ${BIN}, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')`; }
  firstOf(sql, order) { return `CASE WHEN COUNT(${sql}) > 0 THEN SUBSTRING(MIN(CASE WHEN ${sql} IS NOT NULL THEN CONCAT(RIGHT(CONCAT(REPLICATE('0', 19), ${order}), 19), CAST(${sql} AS VARCHAR(MAX))) END), 20, 2147483647) END`; }
  unionText = true;
  rowNumber() { return 'ROW_NUMBER() OVER (ORDER BY (SELECT NULL))'; }
  textSortKey(sql) { return /^\(?\s*NULL\s*\)?$/i.test(String(sql).trim()) ? sql : `CAST(${sql} AS VARCHAR(MAX)) COLLATE ${CI}`; }
  // Text as Power BI compares it equal: its ASCII letters upper (é stays no É), compared exactly.
  asciiUpper(sql, v) {
    if (/^\(?\s*NULL\s*\)?$/i.test(String(sql).trim()) && typeof v !== 'string') return sql;   // a blank: no text to collate
    return typeof v === 'string' ? `${this.str(v.replace(/[a-z]+/g, m => m.toUpperCase()))} COLLATE ${BIN}`
      : `TRANSLATE(CAST(${sql} AS VARCHAR(MAX)) COLLATE ${BIN}, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')`;
  }
  // Fabric drops a varchar literal's trailing spaces in a query over a table (', ' || x is ",x"),
  // but not a cast one's.
  str(v) {
    const s = String(v), lit = `${/[^\x00-\x7f]/.test(s) ? 'N' : ''}'${s.replace(/'/g, "''")}'`;
    return / $/.test(s) ? `CAST(${lit} AS VARCHAR(8000))` : lit;
  }
  bool(v) { return v ? 'CAST(1 AS BIT)' : 'CAST(0 AS BIT)'; }
  // A text constant with a letter outside ASCII (an NVARCHAR, str) as UTF-8 text: REPLACE of a
  // UTF-8 column by an NVARCHAR one removes 1,864 letters of 5,500 for 500 Å on Fabric.
  utf8(s) { return /^N'/.test(s) ? `CAST(${s} COLLATE ${BIN} AS VARCHAR(8000))` : s; }
  standard(name, a, nodes, t) {
    const [x, y, z] = a;
    switch (name) {
      case 'dax_variant': {
        const ft = nodes?.[0]?.t;
        if (ft === 'variant') return x;
        if (ft === 'blank') return 'CAST(NULL AS VARCHAR(1))';
        if (ft === 'int') return `CAST(${x} AS VARCHAR(30))`;
        if (ft === 'double' || ft === 'decimal') return `CONVERT(VARCHAR(40), CAST(${x} AS FLOAT), 3)`;
        if (ft === 'bool') return `CASE WHEN ${x} = 1 THEN 'true' WHEN ${x} = 0 THEN 'false' END`;
        if (ft === 'date' || ft === 'datetime') return `CASE WHEN ${x} IS NULL THEN NULL WHEN CAST(${x} AS DATETIME2(6)) = CAST(CAST(${x} AS DATE) AS DATETIME2(6)) THEN CONCAT('"', CONVERT(VARCHAR(10), CAST(${x} AS DATE), 23), '"') ELSE CONCAT('"', CONVERT(VARCHAR(19), CAST(${x} AS DATETIME2(6)), 120), '"') END`;
        return `CASE WHEN ${x} IS NOT NULL THEN CONCAT('"', REPLACE(REPLACE(CAST(${x} AS VARCHAR(MAX)), CHAR(92), CHAR(92) + CHAR(92)), '"', CHAR(92) + '"'), '"') END`;
      }
      case 'variant_number': return nodes?.[0]?.t === 'variant' ? `(CASE WHEN LEFT(${x}, 1) BETWEEN '0' AND '9' OR LEFT(${x}, 1) = '-' THEN TRY_CAST(${x} AS FLOAT) END)` : undefined;
      case 'variant_text': return nodes?.[0]?.t === 'variant' ? `(CASE WHEN LEFT(${x}, 1) = '"' THEN REPLACE(REPLACE(SUBSTRING(${x}, 2, GREATEST(LEN(${x} + '.') - 3, 0)), CHAR(92) + '"', '"'), CHAR(92) + CHAR(92), CHAR(92)) END)` : undefined;
      // (CHARINDEX finds no empty text, which is at 1.)
      case 'strpos': return `CASE WHEN DATALENGTH(${y}) = 0 THEN 1 ELSE CHARINDEX(${y}, ${x}) END`;
      case 'substring_from': return `SUBSTRING(${x}, ${y}, LEN(${x}))`;
      // Every match (REGEXP_REPLACE replaces each by default; its fourth argument is where it
      // starts, a number: 'g' failed as one).
      case 'regexp_replace': return `REGEXP_REPLACE(${x}, ${y}, ${z})`;
      case 'extract_dow': return `(DATEPART(weekday, ${x}) - 1)`;
      case 'make_date': return `DATEFROMPARTS(${a.join(', ')})`;
      case 'ceil': return `CEILING(${x})`;
      // (REPLACE of a UTF-8 text by an NVARCHAR constant, a letter outside ASCII, removes what it
      // does not match on Fabric: the constant as UTF-8 text, utf8.)
      case 'replace': return `REPLACE(${x}, ${this.utf8(y)}, ${this.utf8(z)})`;
      // The n-th of STRING_SPLIT's parts by their ordinal (none past the last, as a blank).
      case 'split_part': return `(SELECT value FROM STRING_SPLIT(${x}, ${y}, 1) WHERE ordinal = ${z})`;
      case 'date_diff_microsecond': return `DATEDIFF_BIG(microsecond, ${x}, ${y})`;
      case 'add_microseconds': return `DATEADD(microsecond, ${y}, ${x})`;
      // Trailing spaces only (passes/trim.js: text as Power BI loads it), or specified chars.
      case 'trim': if (a.length === 2) return `TRIM(${y} FROM ${x})`; break;
      case 'ltrim': return a.length === 2 ? `LTRIM(${x}, ${y})` : `LTRIM(${x})`;
      case 'rtrim': return a.length === 2 ? `RTRIM(${x}, ${y})` : `RTRIM(${x})`;
      case 'like': return `(${x} LIKE ${y} COLLATE ${BIN})`;
      case 'regexp_like': return `REGEXP_LIKE(${x}, ${y})`;
      case 'regexp_extract': return `REGEXP_SUBSTR(${x}, ${y})`;
      case 'regexp_count': return `CAST(REGEXP_COUNT(${x}, ${y}) AS BIGINT)`;
      case 'trunc': return `ROUND(${x}, 0, 1)`;
      // A fixed decimal (CURRENCY): rounded as a DECIMAL, not as the FLOAT's binary value
      // (1.0001 / 2.0, 0.50005, is 0.5001), as the compiled SQL rounds one.
      case 'round': if (t === 'decimal') return `CAST(ROUND(CAST(${x} AS DECIMAL(38,12)), ${y}) AS DECIMAL(19,4))`;
    }
  }
  // A blank of its type: Fabric's IN over an untyped NULL (an INT) keeps nothing. With no type,
  // text, which converts to the type it meets.
  // A column's blank (a row of constants, a subtotal's key) typed: an untyped NULL is an INT, and
  // two of them CAST alike in an ORDER BY are one term twice to Fabric.
  nullOf(t) { return t === 'string' ? `CAST(NULL AS ${this.type(t)})` : 'NULL'; }
  literal(v, t) {
    if (v === null) return `CAST(NULL AS ${this.type(t) ?? 'VARCHAR(1)'})`;
    // A decimal number with a fraction as a FLOAT: 0.1 is a DECIMAL to T-SQL, so 0.1 + 0.2 = 0.3
    // there, not Power BI's 0.30000000000000004 (iterators-double-point-one-plus-point-two).
    if (t === 'double' && typeof v === 'number' && !Number.isInteger(v)) { const n = this.num(v); return /e/i.test(n) ? n : `${n}E0`; }
    return super.literal(v, t);
  }
  datetime(v) { return /\d:\d/.test(v) ? `CAST(${this.str(v)} AS DATETIME2(6))` : `CAST(${this.str(v)} AS DATE)`; }
  // A number with a fraction as a whole number rounded, half away from zero (CONVERT(2.5, INTEGER)
  // is 3), as Power BI and DuckDB's CAST round it: T-SQL's CAST cuts the fraction off.
  cast(sql, t, from) {
    // (Through FLOAT: a decimal constant's type, DECIMAL(1,1) for -0.5, holds no -1.)
    if (t === 'int' && (from === 'double' || from === 'decimal')) return `CAST(ROUND(CAST(${sql} AS FLOAT), 0) AS BIGINT)`;
    // A double to a fixed decimal as Power BI: ten-thousandths computed as a double, rounded half
    // away from zero (0.00015 is 1.4999999999999998 of them: 0.0001; 2.00025 is 20002.5: 2.0003).
    if (t === 'decimal' && from === 'double') return `CAST(CAST(ROUND(CAST(${sql} AS FLOAT) * 10000, 0) AS DECIMAL(38,0)) / 10000 AS DECIMAL(19,4))`;
    // Text to a date: TRY_CAST, a blank where it is no date, which the plan raises DAX's error of
    // (CAST fails the query, which IFERROR cannot take out: DATEVALUE("45292")).
    if (from === 'string' && (t === 'datetime' || t === 'date')) return `TRY_CAST(${sql} AS ${this.type('datetime')})`;
    if (t === 'decimal' && from === 'int' && !/^-?\d{1,14}$/.test(sql)) return wrapCurrency(sql);
    return super.cast(sql, t, from);
  }
  neg(sql, t) { return t === 'decimal' ? wrapCurrency(`(-${sql})`) : `(-${sql})`; }
  // A quotient that is a fixed decimal (a double's whole ten-thousandths over 10000) as a decimal: a
  // sum of them as FLOATs can fall short of its own count, 1279911 of them read as 1279910
  // (aac blind20261207x47760853195-0031).
  result(sql, op, t, aggregate) { return t !== 'decimal' ? sql : op === 'div' ? `CAST(${sql} AS DECIMAL(19,4))` : wrapResult(sql, op, aggregate); }
  // A fixed decimal multiplied as DECIMAL(18,4): two DECIMAL(19,4) make a precision of 39, which
  // T-SQL cuts to a scale of 7 (1.0001 * 1.0001 is 1.00020001 in Power BI).
  // With a whole multiplier the scale already fits. Keep all 15 integer digits for currency ticks.
  operand(sql, from, to, op, otherType) { return op === 'mul' && from === 'decimal' && otherType !== 'int' ? `CAST(${sql} AS DECIMAL(18,4))` : sql; }
  // Two keys the same, blank with blank: a number, date or boolean as two plain equalities, its
  // value (a blank as a stand-in) and whether it is blank, which Fabric joins by hashing; of IS
  // NOT DISTINCT FROM, (a = b OR both NULL) or EXISTS (a INTERSECT b) it makes nested loops
  // (patterns fuzz3-0126: past 300 s, 2 s so). Text stays IS NOT DISTINCT FROM: ISNULL over it
  // made Fabric time out (tpcdssf fuzz3-0112, -0139: 4 s, past 100 s). Text the same, its
  // trailing spaces too (T-SQL's comparison pads the shorter with spaces).
  isNotDistinct(a, b, t) {
    const pair = (fa, fb, f) => `(${fa} = ${fb} AND ${f(a)} = ${f(b)})`;
    const flag = x => `IIF(${x} IS NULL, 1, 0)`;
    if (t === 'string') {
      const k = this.asciiKey(a, b) ?? this.asciiKey(b, a);
      if (k) return k;
    }
    if (t === 'string') return `(${a} IS NOT DISTINCT FROM ${b} AND DATALENGTH(CAST(${a} AS VARCHAR(MAX))) IS NOT DISTINCT FROM DATALENGTH(CAST(${b} AS VARCHAR(MAX))))`;
    const stand = { int: '0', double: '0', decimal: '0', bool: 'CAST(0 AS BIT)', datetime: "CAST('1900-01-01' AS DATETIME2(6))", date: "CAST('1900-01-01' AS DATE)" }[t];
    return stand ? pair(`ISNULL(${a}, ${stand})`, `ISNULL(${b}, ${stand})`, flag) : `${a} IS NOT DISTINCT FROM ${b}`;
  }
  // Text compared as Power BI does (asciiUpper both sides) with a constant of ASCII only: UPPER
  // of the text, and its length in bytes the constant's, which only ASCII text has (UPPER folds
  // more than ASCII's letters, a letter past ASCII is two bytes or more). TRANSLATE's 26 letters
  // in each comparison went past Fabric's expression limit (a calculation group's items picked
  // by name: iterators-calc-group-maxx-over-items). Else nothing.
  asciiKey(a, c, nonNull = true) {
    const head = 'TRANSLATE(CAST(', tail = ` AS VARCHAR(MAX)) COLLATE ${BIN}, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')`;
    const lit = new RegExp(`^'((?:[ -&(-~]|'')*)' COLLATE ${BIN}$`).exec(c);
    if (!lit || !a.startsWith(head) || !a.endsWith(tail)) return null;
    const x = a.slice(head.length, a.length - tail.length);
    // (x one expression: its parentheses balanced, outside its text constants.)
    let depth = 0;
    for (const ch of x.replace(/'(?:[^']|'')*'/g, '')) {
      depth += ch === '(' ? 1 : ch === ')' ? -1 : 0;
      if (depth < 0) return null;
    }
    if (depth) return null;
    const bytes = lit[1].replace(/''/g, "'").length;
    return `(${nonNull ? `${x} IS NOT NULL AND ` : ''}UPPER(${x}) COLLATE ${BIN} = ${c} AND DATALENGTH(CAST(${x} AS VARCHAR(MAX))) = ${bytes})`;
  }
  type(t) {
    return { int: 'BIGINT', double: 'FLOAT', decimal: 'DECIMAL(19,4)', string: 'VARCHAR(MAX)', bool: 'BIT', datetime: 'DATETIME2(6)', date: 'DATE' }[t];
  }
  div(a, b) { return `(${fl(a)} / NULLIF(${b}, 0))`; }
  // OFFSET needs an ORDER BY: none, when the query has none. FETCH NEXT 0 is invalid in T-SQL,
  // so limitSql uses SELECT TOP (0) to return an empty result preserving the column schema.
  limit(n, offset, ordered = false) {
    if (n == null && !offset) return '';
    return `${ordered ? '' : ' ORDER BY (SELECT NULL)'} OFFSET ${offset ?? 0} ROWS${n != null ? ` FETCH NEXT ${n} ROWS ONLY` : ''}`;
  }
  limitSql(body, n, offset, ordered = false) {
    if (n === 0 || n === 0n) return body.replace(/^SELECT(\s+DISTINCT)?\b/i, 'SELECT$1 TOP (0)');
    return body + this.limit(n, offset, ordered);
  }

  // A value more than a column or a constant, written once in a row the body reads, as the
  // CASE's branches are (plan-sql.js): (SELECT body FROM (SELECT x AS "v0") AS b1). An aggregate
  // over the rows around it can't be in a subquery: as it is.
  bind(vals, body) {
    const at = vals.map((v, i) => (v == null || plain(v) ? -1 : i)).filter(i => i >= 0);
    if (!at.length || !this.alias || vals.some(v => v != null && aggregates(v))) return body(...vals);
    const b = this.alias('b');
    const refs = vals.map((v, i) => (at.includes(i) ? `${b}.${this.ident(`v${i}`)}` : v));
    return `(SELECT ${body(...refs)} FROM (SELECT ${at.map(i => `${vals[i]} AS ${this.ident(`v${i}`)}`).join(', ')}) AS ${b})`;
  }

  // SUBSTITUTE(text, old, new, n): the n-th occurrence only, found by n CHARINDEXes, each from
  // just past the one before (a position is named once: bind); unchanged with fewer. T-SQL
  // splits no text on a text, so n is a constant.
  substituteAt(text, old, to, n) {
    if (n?.k !== 'lit' || typeof n.v !== 'number') throw unsupported('SUBSTITUTE with an instance number that is not a constant, on the SQL endpoint');
    const count = Math.trunc(n.v);
    if (count < 1) throw semantic('SUBSTITUTE: the instance number must be 1 or more');
    if (count > 64) throw unsupported('SUBSTITUTE with an instance number over 64 on the SQL endpoint');
    return this.bind([text, old, to], (x, y, z) => {
      // The old text's length in characters, its trailing spaces counted (LEN leaves them out).
      const len = `(LEN(CONCAT(${y}, 'x')) - 1)`;
      const next = prev => (prev == null ? `CHARINDEX(${y}, ${x} COLLATE ${BIN})`
        : `CASE WHEN ${prev} = 0 THEN 0 ELSE CHARINDEX(${y}, ${x} COLLATE ${BIN}, ${prev} + ${len}) END`);
      const at = (k, prev) => this.bind([`(${next(prev)})`], p => (k === count
        ? `CASE WHEN ${p} = 0 THEN ${x} ELSE STUFF(${x}, ${p}, ${len}, COALESCE(${z}, '')) END` : at(k + 1, p)));
      return at(1, null);
    });
  }

  cond(v) { return `(${v} = 1)`; }
  value(c) { return `CASE WHEN ${c} THEN CAST(1 AS BIT) WHEN NOT (${c}) THEN CAST(0 AS BIT) END`; }
  orFalse(c) { return `(CASE WHEN ${c} THEN 1 ELSE 0 END = 1)`; }
  get always() { return '1 = 1'; }
  get never() { return '1 = 0'; }
  get nestedWith() { return false; }

  // A blank sorts first ascending and last descending as it is; the other way round, by a key first.
  order(v, dir, nulls) {
    if ((dir === 'ASC') === (nulls === 'FIRST')) return `${v} ${dir}`;
    return `CASE WHEN ${v} IS NULL THEN ${nulls === 'FIRST' ? 0 : 1} ELSE ${nulls === 'FIRST' ? 1 : 0} END, ${v} ${dir}`;
  }
  windowOrder(terms) { return `ORDER BY ${terms.length ? terms.join(', ') : '(SELECT NULL)'}`; }
  lateral(sql, alias, outer) { return ` ${outer ? 'OUTER' : 'CROSS'} APPLY (${sql}) AS ${alias}`; }

  // Fabric decorrelates a correlated subquery under ISNULL, but not under COALESCE, which it
  // writes as a CASE that names the subquery twice: a RANKX of 121 rows took 107 s, and 250 ms
  // with ISNULL. So COALESCE((SELECT ...), <a blank>) is ISNULL; ISNULL takes the type of the
  // subquery, which a blank's 0, '', FALSE or day zero keep. Any other COALESCE stays.
  finish(sql) {
    const blanks = new Set(['0', "''", 'CAST(0 AS BIT)', "CAST('1899-12-30' AS DATE)"]);
    const at = [];
    // (Not what a text literal or a quoted name says: 'COALESCE((SELECT 1), 0)' is data.)
    const quoted = [];
    for (const m of sql.matchAll(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g)) quoted.push([m.index, m.index + m[0].length]);
    for (const m of sql.matchAll(/\bCOALESCE\(/g)) {
      if (quoted.some(([from, to]) => m.index >= from && m.index < to)) continue;
      const args = callArgs(sql, m.index + m[0].length);
      if (args?.length === 2 && /^\(\s*SELECT\b/i.test(args[0]) && closes(args[0]) && blanks.has(args[1])) at.push(m.index);
    }
    let out = sql;
    for (const i of at.reverse()) out = `${out.slice(0, i)}ISNULL${out.slice(i + 'COALESCE'.length)}`;
    return out;
  }

  // Fabric writes a CTE where it is read, each time: a definition read in a definition read in
  // ... grows the statement it plans manyfold (a parent-child PATH's, read by three calculated
  // columns: 33 KB of SQL as 730 KB, which ran 70 s or ran it out of resources). Where the SQL
  // written out exceeds INLINE, the definitions that save the most, each a temporary table
  // written first (one is about a second), until it does not: a batch, its last statement the
  // query's. ctes: { name, sql, reads } in order, each read after those it reads.
  statements(ctes, body, bodyReads) {
    const INLINE = 200000;
    const localMap = new Map(this._localStat);
    this._localStat.clear();
    const unquoted = sql => sql.replace(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g, "''");
    const noStr = sql => sql.replace(/'(?:[^']|'')*'/g, "''");
    const names = new Set(ctes.map(c => c.name));
    const scanReads = sql => [...unquoted(sql).matchAll(/\b(?:FROM|JOIN)\s+([a-z]+\d+)\b/gi)].map(m => m[1]).filter(n => names.has(n));
    ctes = ctes.map(c => ({ ...c, reads: scanReads(c.sql) }));
    bodyReads = scanReads(body);
    const byName = new Map(ctes.map(c => [c.name, c]));
    const statByName = new Map();
    for (const c of ctes) {
      const info = localMap.get(c.name);
      if (info && this.finish(info.rawSql) === c.sql) statByName.set(c.name, info);
    }
    const BUILTIN_TVF = new Set(['openjson', 'generate_series', 'string_split']);
    const hasRealTable = sql => {
      for (const m of noStr(sql).matchAll(/(?:^|[\s)])(?:FROM|JOIN)\s+([^\s(,;]+)/gi)) {
        const tok = m[1];
        if (names.has(tok) || BUILTIN_TVF.has(tok.toLowerCase())) continue;
        return true;
      }
      return false;
    };
    // Fabric's distributed PDW optimizer explodes in compile time on correlated multi-stage
    // OPENJSON pipelines whenever the statement touches any Delta or #temp table, while compiling
    // the exact same pipeline locally on the Control Node in milliseconds. Decouple table-backed
    // statistical lifts through local VARCHAR(MAX) JSON variables, and keep table-free queries
    // out of #temp tables so they stay a single Control-Node SELECT.
    const decouple = statByName.size > 0 && [...ctes.map(c => c.sql), body].some(hasRealTable);
    const statGroups = [];
    const lastStatOfGroup = new Map();
    if (decouple) {
      const bySrc = new Map();
      for (const c of ctes) {
        const info = statByName.get(c.name);
        if (!info) continue;
        if (!bySrc.has(info.src)) {
          const g = { src: info.src, rid: info.rid, calls: [] };
          bySrc.set(info.src, g);
          statGroups.push(g);
        }
        bySrc.get(info.src).calls.push(info);
      }
      for (const g of statGroups) lastStatOfGroup.set(g.calls.at(-1).cte, g);
    }
    const hasNondet = name => {
      const seen = new Set();
      const walk = n => {
        if (seen.has(n)) return false;
        seen.add(n);
        const c = byName.get(n);
        if (!c) return false;
        if (/\bNEWID\s*\(/i.test(noStr(c.sql))) return true;
        return c.reads.some(walk);
      };
      return walk(name);
    };
    const temp = new Set();
    for (const c of ctes) {
      if (c.temp) temp.add(c.name);
      else if (/^w\d+$/.test(c.name)) {
        const nonStatUses = bodyReads.filter(r => r === c.name).length
          + ctes.reduce((a, x) => a + (statByName.has(x.name) ? 0 : x.reads.filter(r => r === c.name).length), 0);
        if (nonStatUses > 1 || (decouple && statGroups.some(g => g.src === c.name) && hasNondet(c.name))) temp.add(c.name);
      }
    }
    // Each definition's size written out (a temporary table's, its name), and the times the
    // query's statement writes it. Decoupled statistical CTEs become 1-line projections over _out.
    const effLen = c => (decouple && statByName.has(c.name) ? 64 : c.sql.length);
    const effReads = c => (decouple && statByName.has(c.name) ? [] : c.reads);
    const measure = () => {
      const size = new Map();
      for (const c of ctes) size.set(c.name, effLen(c) + effReads(c).reduce((a, r) => a + (temp.has(r) ? 0 : size.get(r)), 0));
      const times = new Map(ctes.map(c => [c.name, 0]));
      for (const r of bodyReads) times.set(r, times.get(r) + 1);
      for (const c of [...ctes].reverse()) {
        const k = temp.has(c.name) ? 1 : times.get(c.name);
        for (const r of effReads(c)) times.set(r, times.get(r) + k);
      }
      const total = Math.max(
        body.length + bodyReads.reduce((a, r) => a + (temp.has(r) ? 0 : size.get(r)), 0),
        ...[...temp].map(t => size.get(t)),
      );
      return { size, times, total };
    };
    // Inline-size budget (INLINE = 200000): Fabric Warehouse charges ~2-3s of DDL/metadata overhead
    // per #temp table, so only materialize CTEs into #temp when CTE expansion exceeds INLINE.
    for (let m = measure(); m.total > INLINE && temp.size < 12;) {
      let best = null, saves = 0;
      for (const c of ctes) {
        if (temp.has(c.name)) continue;
        if (statByName.size && !decouple && /^w\d+$/.test(c.name)) continue;
        const s = (m.times.get(c.name) - 1) * m.size.get(c.name);
        if (s > saves) { best = c.name; saves = s; }
      }
      if (!best) break;
      temp.add(best);
      m = measure();
    }
    if (!temp.size && !decouple) return null;
    // A statement: the definitions it reads that are not tables, as its WITH; a table's name #vN_h,
    // h the batch's own (Fabric binds a batch's names before it runs, a #vN another batch of the
    // session left the columns of that one), each dropped after the query.
    let h = 0x811c9dc5;
    for (const t of [...ctes.map(c => c.sql), body]) for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193) >>> 0;
    const tbl = n => `#${n}_${h.toString(16).padStart(8, '0')}`;
    const quoted = sql => [...sql.matchAll(/'(?:[^']|'')*'|"(?:[^"]|"")*"/g)].map(q => [q.index, q.index + q[0].length]);
    const rename = sql => {
      const qs = quoted(sql);
      return sql.replace(/\b(FROM|JOIN) ([a-z]+\d+)\b/g, (all, kw, n, at) => (temp.has(n) && !qs.some(([a, b]) => at >= a && at < b) ? `${kw} ${tbl(n)}` : all));
    };
    const liveByName = new Map(ctes.map(c => [c.name, { name: c.name, sql: c.sql, reads: c.reads }]));
    const order = ctes.map(c => c.name);
    const withOf = (reads, sql) => {
      const need = new Set();
      const add = n => { if (temp.has(n) || need.has(n)) return; need.add(n); liveByName.get(n).reads.forEach(add); };
      reads.forEach(add);
      const list = order.filter(n => need.has(n)).map(n => `${n} AS (${rename(liveByName.get(n).sql)})`);
      return `${list.length ? `WITH ${list.join(',\n')}\n` : ''}${rename(sql)}`;
    };
    const out = [];
    for (const c of ctes) {
      if (temp.has(c.name)) {
        out.push(`DROP TABLE IF EXISTS ${tbl(c.name)};\n${withOf(c.reads, `SELECT * INTO ${tbl(c.name)} FROM (${c.sql}) AS ${c.name}`)};`);
      }
      const g = lastStatOfGroup.get(c.name);
      if (g) {
        const allArgs = [], callArgSlices = [];
        for (const info of g.calls) {
          const start = allArgs.length;
          for (const e of info.argExprs) allArgs.push(this.finish(e));
          callArgSlices.push([start, allArgs.length]);
        }
        const inVar = `@_in_${g.src}`;
        const packFields = [
          `CAST(_s.${g.rid} AS VARCHAR(30))`,
          ...allArgs.map(e => `ISNULL(CONVERT(VARCHAR(40), ${e}, 3), 'null')`),
        ].join(", ',', ");
        const packSql = `SELECT ${inVar} = CONCAT('[', STRING_AGG(CAST(CONCAT('[', ${packFields}, ']') AS VARCHAR(MAX)), ','), ']') FROM ${g.src} AS _s`;
        out.push(`DECLARE ${inVar} VARCHAR(MAX);\n${withOf([g.src, ...scanReads(packSql)], packSql)};`);
        const CHUNK = 8, numChunks = Math.ceil(g.calls.length / CHUNK);
        for (let ci = 0; ci < numChunks; ci++) {
          const sliceCalls = g.calls.slice(ci * CHUNK, (ci + 1) * CHUNK);
          const sliceRanges = callArgSlices.slice(ci * CHUNK, (ci + 1) * CHUNK);
          const suf = numChunks === 1 ? g.src : `${g.src}_${ci}`;
          const outVar = `@_out_${suf}`, inCte = `_in_${suf}`, outCte = `_out_${suf}`;
          const needIdx = new Set();
          for (const [a, b] of sliceRanges) for (let k = a; k < b; k++) needIdx.add(k);
          const inWith = [`${g.rid} BIGINT '$[0]'`, ...[...needIdx].map(k => `_a${k} FLOAT '$[${k + 1}]'`)].join(', ');
          const localCtes = [`${inCte} AS (SELECT * FROM OPENJSON(ISNULL(${inVar}, '[]')) WITH (${inWith}))`];
          for (let j = 0; j < sliceCalls.length; j++) {
            const info = sliceCalls[j], [a, b] = sliceRanges[j];
            const cols = [];
            for (let k = a; k < b; k++) cols.push(`_a${k}`);
            localCtes.push(`${info.cte} AS (${this.finish(info.localSql(inCte, cols))})`);
          }
          const outFields = [
            `CAST(_s.${g.rid} AS VARCHAR(30))`,
            ...sliceCalls.map((_, j) => `ISNULL(CONVERT(VARCHAR(40), _x${j}.val, 3), 'null')`),
          ].join(", ',', ");
          const joins = sliceCalls.map((info, j) => ` LEFT JOIN ${info.cte} AS _x${j} ON _s.${g.rid} = _x${j}.${g.rid}`).join('');
          out.push(`DECLARE ${outVar} VARCHAR(MAX);\nWITH ${localCtes.join(',\n')}\nSELECT ${outVar} = CONCAT('[', STRING_AGG(CAST(CONCAT('[', ${outFields}, ']') AS VARCHAR(MAX)), ','), ']') FROM ${inCte} AS _s${joins};`);
          const outWith = [`${g.rid} BIGINT '$[0]'`, ...sliceCalls.map((_, j) => `_v${j} FLOAT '$[${j + 1}]'`)].join(', ');
          liveByName.set(outCte, { name: outCte, sql: `SELECT * FROM OPENJSON(ISNULL(${outVar}, '[]')) WITH (${outWith})`, reads: [] });
          order.splice(order.indexOf(sliceCalls[0].cte), 0, outCte);
          for (let j = 0; j < sliceCalls.length; j++) {
            const cteName = sliceCalls[j].cte;
            liveByName.set(cteName, { name: cteName, sql: `SELECT ${g.rid}, _v${j} AS val FROM ${outCte}`, reads: [outCte] });
          }
        }
      }
    }
    out.push(`${withOf(bodyReads, body)};`);
    const temps = ctes.filter(c => temp.has(c.name));
    if (temps.length) out.push(`DROP TABLE ${temps.map(c => tbl(c.name)).join(', ')};`);
    return out.join('\n');
  }

  blankOf(t) {
    if (t === 'bool') return 'CAST(0 AS BIT)';
    if (t === 'datetime' || t === 'date') return "CAST('1899-12-30' AS DATE)";
    return super.blankOf(t);
  }

  // As DAX converts: 3.0 as "3", 0.1 + 0.2 as "0.3" (15 digits), 1E+20; a date as 1/5/2024, with
  // the time when it is not midnight; TRUE as "TRUE".
  // A number as DAX writes it (15 significant digits): .NET's G15, but below 1 with no exponent
  // where its zeros after the point and its digits are 15 at most (0.0000123, not 1.23E-05),
  // read off its E14 form (d.ddddddddddddddE-ddd). `bind` names a value once: this.bind's
  // subqueries, or (inside an aggregate, which takes none) the value written where it is read.
  generalNumber(x, bind) {
    return bind([x], v => bind([`FORMAT(ABS(CAST(${v} AS FLOAT)), 'E14', 'en-US')`], e => bind([`REPLACE(LEFT(${e}, 16), '.', '')`, `CAST(SUBSTRING(${e}, 18, 4) AS INT)`], (m, ex) => bind([`LEFT(${m}, 16 - PATINDEX('%[^0]%', REVERSE(${m})))`], digits => {
        const sci = `LEFT(${digits}, 1) + CASE WHEN LEN(${digits}) > 1 THEN '.' + SUBSTRING(${digits}, 2, 14) ELSE '' END + 'E-' + CASE WHEN -${ex} < 10 THEN '0' ELSE '' END + CAST(-${ex} AS VARCHAR(5))`;
        const small = `CASE WHEN -${ex} - 1 + LEN(${digits}) > 15 THEN ${sci} ELSE '0.' + REPLICATE('0', -${ex} - 1) + ${digits} END`;
        return `CASE WHEN ${v} IS NULL THEN NULL WHEN CAST(${v} AS FLOAT) = 0 THEN CASE WHEN LEFT(CONVERT(VARCHAR(40), CAST(${v} AS FLOAT), 3), 1) = '-' THEN '-0' ELSE '0' END WHEN ${ex} < 0 THEN CASE WHEN CAST(${v} AS FLOAT) < 0 THEN '-' ELSE '' END + ${small} ELSE FORMAT(CAST(${v} AS FLOAT), 'G15', 'en-US') END`;
      }))));
  }
  text(sql, t) {
    if (t === 'double' || t === 'decimal') return this.generalNumber(sql, (vals, f) => f(...vals));
    if (t === 'datetime' || t === 'date') return this.bind([sql], sql => {
      const ts = `CAST(${sql} AS DATETIME2(6))`;
      // (Day zero first: its midnight is 12:00:00 AM, as the common definition has it, passes/text.js.)
      return `CASE WHEN CAST(${sql} AS DATE) = CAST('1899-12-30' AS DATE) THEN FORMAT(${ts}, 'h:mm:ss tt', 'en-US')
        WHEN ${ts} = CAST(CAST(${sql} AS DATE) AS DATETIME2(6)) THEN FORMAT(${ts}, 'M/d/yyyy', 'en-US')
        ELSE FORMAT(${ts}, 'M/d/yyyy h:mm:ss tt', 'en-US') END`;
    });
    if (t === 'bool') return `CASE ${sql} WHEN 1 THEN 'TRUE' WHEN 0 THEN 'FALSE' END`;
    return `CAST(${sql} AS VARCHAR(MAX))`;
  }


  series(start, end, step, t) {
    const n = `CAST(FLOOR(${fl(`(${end}) - (${start})`)} / (${step})) AS BIGINT)`;
    if (t === 'datetime') {
      const days = `CAST(FLOOR(${fl(`DATEDIFF(DAY, ${start}, ${end})`)} / (${step}) + 1e-9) AS BIGINT)`;
      return `(SELECT CAST(DATEADD(DAY, CAST(value * (${step}) AS INT), CAST(${start} AS DATETIME2(6))) AS DATE) AS v FROM GENERATE_SERIES(CAST(0 AS BIGINT), ${days}))`;
    }
    if (t === 'int') return `(SELECT value AS v FROM GENERATE_SERIES(CAST(${start} AS BIGINT), CAST(${end} AS BIGINT), CAST(${step} AS BIGINT)))`;
    return `(SELECT ${start} + ${step} * value AS v FROM GENERATE_SERIES(CAST(0 AS BIGINT), ${n}))`;
  }

  fn(name, a, nodes = []) {
    if (name.startsWith('dax_')) {
      // FORMAT in a culture: its separators and names.
      if (name === 'dax_format_number') return formatNumber(this, a[0], JSON.parse(nodes[1].v), nodes[0].t, nodes[2].v);
      if (name === 'dax_format_date') return formatDate(this, a[0], JSON.parse(nodes[1].v), nodes[2].v);
      const sql = financialSQL(name, a, nodes) ?? mathSQL(this, name, a, nodes) ?? statisticalSQL(this, name, a);
      if (sql != null) return sql;
    }
    const TEXT = { left: [0], right: [0], mid: [0], len: [0], upper: [0], lower: [0], trim: [0], trim_ends: [0], substitute: [0, 1, 2], replace: [0, 3],
      search: [0, 1], find: [0, 1], rept: [0], exact: [0, 1], unicode: [0], containsstring: [0, 1], containsstringexact: [0, 1],
      pathlength: [0], pathitem: [0], pathitemreverse: [0], pathcontains: [0, 1] };
    if (TEXT[name]) a = a.map((v, i) => (TEXT[name].includes(i) && nodes[i] && nodes[i].t !== 'string' && nodes[i].t !== 'blank' ? this.text(v, nodes[i].t) : v));
    const [x, y, z, w] = a;
    switch (name) {
      case 'isblank': return `(${x} IS NULL)`;
      // No NaN: the value that stands for one (tsql-math.js; the financial functions' too).
      case 'isnan': return `CASE WHEN ${x} = ${NAN} THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END`;
      case 'coalesce': return `COALESCE(${a.join(', ')})`;
      case 'greatest': return `GREATEST(${a.join(', ')})`;
      case 'least': return `LEAST(${a.join(', ')})`;
      case 'divide': return a.length === 2 ? `(${fl(x)} / NULLIF(${y}, 0))`
        : this.bind([x, y, z], (x, y, z) => `CASE WHEN COALESCE(${y}, 0) = 0 THEN ${z} ELSE ${fl(x)} / ${y} END`);
      case 'iseven': return `(CAST(ROUND(${x}, 0, 1) AS BIGINT) % 2 = 0)`;
      case 'isodd': return `(CAST(ROUND(${x}, 0, 1) AS BIGINT) % 2 <> 0)`;
      // An error that has the type of the branch it is in: text is the lowest of the types.
      case 'error': return `CAST(CAST(${x} AS INT) AS VARCHAR(1))`;
      // SUBSTITUTE(x, old, new, n): each occurrence looked for from the character after the one
      // before's start, each position a value of its own (bind), so each names the one before
      // once (the plan's chain names it three times, which Fabric writes out where it is read:
      // 2^n). n a constant: that many; else up to 10, the n-th of them.
      // Text as a date as en-US writes one (3/5/2024, March 5, 2024, 29-Feb-2024, March 2024):
      // .NET's parser (TRY_PARSE), but a time alone the day of no date (Power BI: DATEVALUE("12:30")
      // is 1899-12-30, not today) and D.M.Y none (DATEVALUE("05.03.2024") an error). The plan's own
      // parser, a CASE over each form, past Fabric's expression services limit for a few in a row.
      case 'parse_number': {
        const t = `TRIM(${x})`, s = `REPLACE(REPLACE(${t}, ',', ''), '$', '')`;
        const neg = `(LEFT(${s}, 1) = '(' AND RIGHT(${s}, 1) = ')')`;
        const inner = `CASE WHEN ${neg} THEN SUBSTRING(${s}, 2, GREATEST(LEN(${s}) - 2, 0)) ELSE ${s} END`;
        const d = `COALESCE(TRY_CONVERT(DATE, ${t}, 23), TRY_CONVERT(DATE, ${t}, 101), TRY_CAST(${t} AS DATE))`;
        const tm = `TRY_CAST(${t} AS TIME)`;
        return `CASE WHEN ${t} IS NULL OR DATALENGTH(${t}) = 0 THEN NULL
          WHEN TRY_CAST(${inner} AS FLOAT) IS NOT NULL THEN CASE WHEN ${neg} THEN -TRY_CAST(${inner} AS FLOAT) ELSE TRY_CAST(${inner} AS FLOAT) END
          WHEN REGEXP_LIKE(${t}, '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$|^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$') THEN CAST(DATEDIFF_BIG(microsecond, ${DAY0}, ${d}) AS FLOAT) / 86400000000.0
          WHEN REGEXP_LIKE(${t}, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})? ?([AaPp][Mm])?$') THEN CAST(DATEDIFF_BIG(microsecond, CAST('00:00:00' AS TIME), ${tm}) AS FLOAT) / 86400000000.0 END`;
      }
      case 'parse_datetime': return this.bind([`TRIM(${x})`], t => `CASE
        WHEN REGEXP_LIKE(${t}, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?$') THEN CAST('1899-12-30' AS DATETIME2(6))
        WHEN REGEXP_LIKE(${t}, '^[0-9]{1,2}[.][0-9]{1,2}[.][0-9]{2,4}$') THEN NULL
        ELSE TRY_PARSE(${t} AS DATETIME2(6) USING 'en-US') END`);
      case 'replace_nth': {
        const k = nodes[3]?.k === 'lit' && Number.isInteger(nodes[3].v) ? nodes[3].v : null;
        if (k != null && k < 1) return 'CAST(NULL AS VARCHAR(MAX))';
        const count = k ?? 10;
        return this.bind([a[0], a[1], a[2], k == null ? a[3] : null], (x, old, neu, n) => {
          const lo = `(LEN(CONCAT(${old}, 'x')) - 1)`;
          const find = prev => (prev == null ? `CHARINDEX(${old}, ${x} COLLATE ${BIN})`
            : `CASE WHEN ${prev} = 0 THEN 0 ELSE CHARINDEX(${old}, ${x} COLLATE ${BIN}, ${prev} + 1) END`);
          const done = p => `CASE WHEN ${x} IS NULL OR ${lo} = 0 OR ${p} = 0 THEN ${x}
            ELSE CONCAT(LEFT(${x}, ${p} - 1), ${neu}, SUBSTRING(${x}, ${p} + ${lo}, 2147483647)) END`;
          const step = (i, prev, seen) => this.bind([`(${find(prev)})`], p => {
            const all = [...seen, p];
            if (i < count) return step(i + 1, p, all);
            return done(k != null ? p : `CASE ${n} ${all.map((v, j) => `WHEN ${j + 1} THEN ${v}`).join(' ')} ELSE 0 END`);
          });
          return step(1, null, []);
        });
      }
      // math
      case 'abs': return `ABS(${x})`;
      case 'sign': return `SIGN(${x})`;
      case 'sqrt': return `SQRT(${x})`;
      case 'exp': return `EXP(${x})`;
      case 'ln': return `LOG(${x})`;
      case 'log10': return `LOG10(${x})`;
      case 'log': return `(LOG(${x}) / LOG(${y}))`;
      case 'power': return `POWER(${fl(x)}, ${y})`;
      case 'mod': return this.bind([x, y], (x, y) => `(${x} - ${y} * FLOOR(${fl(x)} / ${y}))`);
      case 'quotient': return `CAST(ROUND(${fl(x)} / ${y}, 0, 1) AS BIGINT)`;
      // (A constant with a fraction is a DECIMAL as wide as its digits: ROUND(-0.5, 0) overflows it.)
      case 'round': return `ROUND(${/^-?\d*\.\d+$/.test(String(x).trim()) ? `CAST(${x} AS FLOAT)` : x}, ${int(y)})`;
      case 'checked_currency': return x;   // result() wrapped the product
      case 'currency_from_ticks': return `(${x} * 0.0001)`;
      // A fixed decimal: four places, rounded from the value's decimal digits (a FLOAT's ROUND sees
      // 0.50005 as 0.50004999...), within a 64-bit count of ten-thousandths.
      case 'currency': return this.bind([x], x => `CASE WHEN ABS(${x}) >= 922337203685477.5808
        THEN ${this.fn('error', [this.str('DAX: the result of a conversion or arithmetic operation is too large or too small for a fixed decimal number')])}
        ELSE CAST(ROUND(CAST(${x} AS DECIMAL(38,12)), 4) AS DECIMAL(19,4)) END`);
      // The value scaled to the digit that is kept is read to 15 significant digits before it is
      // cut, as Power BI does (duckdb.js).
      case 'roundup': return this.bind([x, y], (x, y) => `(SIGN(${x}) * CEILING(${g15(`ABS(${x}) * POWER(10e0, ${y})`)}) / POWER(10e0, ${y}))`);
      case 'rounddown': case 'trunc': return this.bind([x, y], (x, y) => `(ROUND(${g15(`${x} * POWER(10e0, ${y})`)}, 0, 1) / POWER(10e0, ${y}))`);
      case 'int': return `CAST(FLOOR(${x}) AS BIGINT)`;
      case 'ceiling': return y ? this.bind([y], y => `(CEILING(${g15(`${fl(x)} / ${y}`)}) * ${y})`) : `CEILING(${x})`;
      case 'floor': return y ? this.bind([y], y => `(FLOOR(${g15(`${fl(x)} / ${y}`)}) * ${y})`) : `FLOOR(${x})`;
      case 'mround': return this.bind([y], y => `(ROUND(${g15(`${fl(x)} / ${y}`)}, 0) * ${y})`);
      case 'even': return `CAST(SIGN(${x}) * CEILING(ABS(${fl(x)}) / 2) * 2 AS BIGINT)`;
      case 'odd': return `CAST(SIGN(${x}) * (CEILING((ABS(${fl(x)}) + 1) / 2) * 2 - 1) AS BIGINT)`;
      case 'value': return `CAST(${x} AS FLOAT)`;
      case 'cast': return this.cast(x, JSON.parse(y.replace(/^'|'$/g, '"')), nodes?.[0]?.t);
      // text
      // A length below 0 none: T-SQL raises on one, also in a CASE branch not taken that it folds
      // as a constant (the plan has DAX's checks of the lengths a query gives).
      case 'left': return `LEFT(${x}, ${atLeast0(y ?? '1')})`;
      case 'right': return `RIGHT(${x}, ${atLeast0(y ?? '1')})`;
      case 'mid': return `SUBSTRING(${x}, ${y}, ${atLeast0(z)})`;
      // LEN leaves out trailing spaces, so they are counted as dots; a blank stays blank (NULL + 'x'
      // is 'x' on Fabric's connection).
      case 'len': return `LEN(REPLACE(${x}, ' ', '.'))`;
      case 'upper': return `UPPER(${x})`;
      case 'lower': return `LOWER(${x})`;
      case 'trim': return `REGEXP_REPLACE(TRIM(${x}), ' {2,}', ' ')`;
      case 'trim_ends': return `TRIM(${x})`;
      case 'substitute':
        if (w === undefined) return `REPLACE(${x} COLLATE ${BIN}, ${this.utf8(y)}, ${this.utf8(z)})`;
        return this.substituteAt(x, y, z, nodes[3]);
      case 'replace': return `(LEFT(${x}, ${y} - 1) || ${w} || SUBSTRING(${x}, ${y} + ${z}, 2147483647))`;
      case 'search': case 'find': return this.bind([x, y, z, w], (x, y, z, w) => {
        const s = v => (name === 'search' ? `LOWER(${v})` : `${v} COLLATE ${BIN}`);
        const pos = `CHARINDEX(${s(`COALESCE(${x}, '')`)}, ${s(`COALESCE(${y}, '')`)}, ${z})`;
        // = takes " " for "": the text's length says whether it is empty.
        return `CASE WHEN DATALENGTH(COALESCE(${x}, '')) = 0 THEN ${z} WHEN ${pos} = 0 THEN ${w} ELSE ${pos} END`;
      });
      // (Of a VARCHAR(MAX): REPLICATE of a shorter type stops at 8,000 bytes.)
      case 'rept': return `REPLICATE(CAST(${x} AS VARCHAR(MAX)), ${int(y)})`;
      // The lengths as one type: a constant with a letter outside ASCII is an NVARCHAR, two bytes a
      // letter, beside a column's UTF-8.
      // A value (valueFns): a bound value's subquery selects no condition; each side written once.
      // A number as DAX writes it (15 significant digits): .NET's G15, but below 1 with no
      // exponent where its zeros after the point and its digits are 15 at most (0.0000123, not
      // 1.23E-05), read off its E14 form (d.ddddddddddddddE-ddd).
      case 'general_number': return this.generalNumber(x, (vals, f) => this.bind(vals, f));
      case 'exact': return `CAST(${this.bind([x, y], (x, y) => `CASE WHEN COALESCE(${x}, '') COLLATE ${BIN} = COALESCE(${y}, '') AND DATALENGTH(CAST(COALESCE(${x}, '') AS NVARCHAR(MAX))) = DATALENGTH(CAST(COALESCE(${y}, '') AS NVARCHAR(MAX))) THEN 1 ELSE 0 END`)} AS BIT)`;
      case 'unichar': return `NCHAR(${int(x)})`;
      // (Under a collation of supplementary characters (SC): a character past U+FFFF's code, not its
      // first UTF-16 half's.)
      case 'unicode': return `UNICODE(CAST(${x} AS NVARCHAR(4000)) COLLATE ${CI})`;
      case 'containsstring': return `(DATALENGTH(COALESCE(${y}, '')) = 0 OR CHARINDEX(LOWER(COALESCE(${y}, '')), LOWER(COALESCE(${x}, ''))) > 0)`;
      case 'containsstringexact': return `(DATALENGTH(COALESCE(${y}, '')) = 0 OR CHARINDEX(COALESCE(${y}, '') COLLATE ${BIN}, COALESCE(${x}, '')) > 0)`;
      // A path's items: "" is a path of none, and a blank path's length is blank; a position past
      // either end is blank.
      // The separators counted in letters (each written twice is one letter more), not in bytes:
      // a constant with a letter outside ASCII is two bytes a letter.
      case 'pathlength': return `CASE WHEN ${x} = '' THEN 0 ELSE LEN(REPLACE(${x}, '|', '||')) - LEN(${x}) + 1 END`;
      case 'pathitem': return `(SELECT value FROM STRING_SPLIT(NULLIF(${x}, ''), '|', 1) WHERE ordinal = ${y})`;
      case 'pathitemreverse': return `(SELECT value FROM STRING_SPLIT(NULLIF(${x}, ''), '|', 1) WHERE ordinal = LEN(REPLACE(${x}, '|', '||')) - LEN(${x}) + 2 - ${y})`;
      case 'pathcontains': return `(NULLIF(${x}, '') IS NOT NULL AND CHARINDEX('|' || ${y} || '|' COLLATE ${BIN}, '|' || ${x} || '|') > 0)`;
      case 'combinevalues': return `CONCAT_WS(${x}, ${a.slice(1).map((v, i) => `COALESCE(${nodes[i + 1] ? this.text(v, nodes[i + 1].t) : `CAST(${v} AS VARCHAR(MAX))`}, '')`).join(', ')})`;
      case 'format_date': return formatDate(this, x, JSON.parse(nodes[1].v));
      case 'format_number': return formatNumber(this, x, JSON.parse(nodes[1].v), nodes[0].t);
      case 'date_serial': return `(${fl(`DATEDIFF_BIG(MICROSECOND, ${DAY0}, CAST(${x} AS DATETIME2(6)))`)} / 86400000000)`;
      case 'serial_date': return `DATEADD(MILLISECOND, CAST(ROUND((${fl(x)} - FLOOR(${x})) * 86400000, 0) AS INT), DATEADD(DAY, CAST(FLOOR(${x}) AS INT), ${DAY0}))`;
      // dates
      case 'date': return `CAST(DATEADD(DAY, ${int(z)} - 1, DATEADD(MONTH, ${int(y)} - 1, DATEFROMPARTS(${int(x)}, 1, 1))) AS DATE)`;
      // A time is a date and time on day zero (1899-12-30), as in DAX.
      // Hours past 23, minutes and seconds past 59 carry, and the day they make is dropped.
      case 'time': return `DATEADD(MILLISECOND, CAST(CAST(ROUND((${x} * 3600 + ${y} * 60 + ${fl(z)}) * 1000, 0) AS BIGINT) % 86400000 AS INT), ${DAY0})`;
      // A date and time plus another: the second's time since day zero added to the first.
      case 'add_datetimes': return this.bind([x, y], (x, y) => {
        const T = v => `COALESCE(CAST(${v} AS DATETIME2(6)), ${DAY0})`;
        return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE DATEADD(MILLISECOND, DATEDIFF(MILLISECOND, CAST(CAST(${T(y)} AS DATE) AS DATETIME2(6)), ${T(y)}),
          DATEADD(DAY, DATEDIFF(DAY, ${DAY0}, ${T(y)}), ${T(x)})) END`;
      });
      case 'year': case 'month': case 'day': return `${name.toUpperCase()}(${x})`;
      case 'hour': case 'minute': case 'second': case 'quarter': return `DATEPART(${name.toUpperCase()}, ${x})`;
      case 'weekday': return this.bind([x, y], (x, y) => `CASE ${int(y)} WHEN 2 THEN ${isodow(x)} WHEN 3 THEN ${isodow(x)} - 1 ELSE ${dow(x)} + 1 END`);
      case 'weeknum': return this.bind([x, y], (x, y) => {
        const jan1 = `DATEFROMPARTS(YEAR(${x}), 1, 1)`;
        return `CASE WHEN ${int(y)} = 21 THEN DATEPART(ISO_WEEK, ${x})
        WHEN ${int(y)} = 2 THEN CAST(FLOOR((DATEPART(DAYOFYEAR, ${x}) - 1 + ${isodow(jan1)} - 1) / 7.0) + 1 AS BIGINT)
        ELSE CAST(FLOOR((DATEPART(DAYOFYEAR, ${x}) - 1 + ${dow(jan1)}) / 7.0) + 1 AS BIGINT) END`;
      });
      case 'eomonth': return `EOMONTH(${x}, ${int(y)})`;
      case 'add_interval': {
        const u = unit(z), n = /^-?\d{1,9}$/.test(y) ? y : int(y);
        if (u === 'WEEK') return `DATEADD(DAY, 7 * ${n}, ${x})`;
        return `DATEADD(${u}, ${n}, ${x})`;
      }
      // DATEDIFF counts weeks that start on Sunday, as DAX does.
      case 'datediff': return `DATEDIFF_BIG(${unit(z)}, ${x}, ${y})`;
      case 'start_of': return `CAST(DATETRUNC(${unit(y)}, ${x}) AS DATE)`;
      case 'end_of': {
        const u = unit(y);
        if (u === 'MONTH') return `EOMONTH(${x})`;
        if (u === 'DAY') return `CAST(${x} AS DATE)`;
        return `CAST(DATEADD(DAY, -1, DATEADD(MONTH, ${u === 'YEAR' ? 12 : 3}, DATETRUNC(${u}, ${x}))) AS DATE)`;
      }
      case 'today': return 'CAST(GETDATE() AS DATE)';
      case 'now': return 'CAST(SYSDATETIME() AS DATETIME2(6))';
      case 'utctoday': return 'CAST(SYSUTCDATETIME() AS DATE)';
      case 'utcnow': return 'CAST(SYSUTCDATETIME() AS DATETIME2(6))';
      // A row of values, for counting distinct rows: one text key, each value marked as blank or
      // not and written exactly (a number to its 17 digits, a date to the microsecond).
      case 'row': return `CONCAT(${a.map((v, i) => {
        const t = nodes[i]?.t;
        const s = t === 'double' || t === 'decimal' ? `CONVERT(VARCHAR(40), ${fl(v)}, 3)`
          : t === 'datetime' || t === 'date' ? `CONVERT(VARCHAR(40), CAST(${v} AS DATETIME2(6)), 126)` : `CAST(${v} AS VARCHAR(MAX))`;
        return `CASE WHEN ${v} IS NULL THEN 'n' ELSE 'v' || ${s} END`;
      }).join(', CHAR(31), ')})`;
      // A fixed decimal over a whole number: the exact quotient of ten-thousandths, rounded half
      // away from zero. Over 0 (or, for /, a blank): DIVIDE's alternate, or blank for / (T-SQL
      // has no infinity).
      case 'cydiv': case 'cydivide': return this.bind([x, y, z], (x, y, z) => {
        const n = `CAST(ROUND(${x} * 10000, 0) AS DECIMAL(38,0))`, d = `CAST(${y} AS DECIMAL(38,0))`;
        const zero = name === 'cydiv' ? 'NULL' : z ?? 'NULL';
        return `CASE WHEN COALESCE(${y}, 0) = 0 THEN ${zero}
          ELSE CAST(SIGN(${n}) * SIGN(${d}) * FLOOR((2 * ABS(${n}) + ABS(${d})) / (2 * ABS(${d}))) / 10000 AS DECIMAL(19,4)) END`;
      });
      // No factorial in T-SQL: its values, a whole number of 64 bits (0! to 20!), then to 170! the
      // double Power BI's is, n times n - 1 ... times 1 (25! 1.5511210043330984E+25, not the
      // exact 1.5511210043330986E+25); past them (past 1E+308), the sum of their logarithms.
      case 'fact': return this.bind([x], n => `CASE WHEN ${n} <= 20 THEN CAST(${this.factTable(n)} AS FLOAT)
        WHEN ${n} <= 170 THEN CASE ${n} ${FACTS} END
        ELSE EXP(${over('SUM', 'LOG(CAST(value AS FLOAT))', 1, n)}) END`);
    }
    return super.fn(name, a);
  }

  // No FILTER: an aggregate over the rows a condition keeps is over a CASE that is blank for the others.
  agg(fn, x, extra = {}) {
    const f = extra.filter;
    const only = v => (f ? `CASE WHEN ${f} THEN ${v} END` : v);
    // Fabric adds up FLOATs in parallel, in an order of its own each time, so one measure written
    // twice (a RANKX's row and the rows it ranks) can differ in its last digit: 186445.7199999998
    // and 186445.72, and the row ranks below itself. A DECIMAL's sum is the same in any order.
    const exact = v => `CAST(${v} AS DECIMAL(38,15))`;
    switch (fn) {
      // A whole number's sum as 64 bits: SUM of an INT column is an INT, and overflows as one.
      // extra.exact: a sum/avg of floating-point values as a DECIMAL's, the same in any order.
      case 'sum': return extra.keep ? `SUM(${exact(only(x))})` : extra.exact && extra.t === 'double' ? `CAST(SUM(${exact(only(x))}) AS FLOAT)` : extra.t === 'int' ? `SUM(CAST(${only(x)} AS BIGINT))` : extra.t === 'decimal' ? wrapCurrency(`SUM(${only(x)})`) : `SUM(${only(x)})`;
      case 'avg': return extra.exact && extra.t === 'double' ? `CAST(AVG(${exact(only(x))}) AS FLOAT)` : `AVG(${fl(only(x))})`;
      case 'min': return `MIN(${only(x)})`;
      case 'max': return `MAX(${only(x)})`;
      case 'count': return `NULLIF(COUNT_BIG(${only(x)}), 0)`;
      case 'count0': return `COUNT_BIG(${only(x)})`;
      case 'countrows': return f ? `NULLIF(COUNT_BIG(${only(1)}), 0)` : 'NULLIF(COUNT_BIG(*), 0)';
      // DAX counts a blank as a value.
      case 'dcount': return `(COUNT_BIG(DISTINCT ${only(x)}) + MAX(${only(`CASE WHEN ${x} IS NULL THEN 1 ELSE 0 END`)}))`;
      case 'dcount0': return `COUNT_BIG(DISTINCT ${only(x)})`;
      case 'dcountnb': return `NULLIF(COUNT_BIG(DISTINCT ${only(x)}), 0)`;
      case 'countblank': return `NULLIF(COUNT_BIG(CASE WHEN ${x} IS NULL${f ? ` AND ${f}` : ''} THEN 1 END), 0)`;
      case 'hasone': return `CASE WHEN COUNT_BIG(DISTINCT ${only(x)}) + MAX(${only(`CASE WHEN ${x} IS NULL THEN 1 ELSE 0 END`)}) = 1 THEN CAST(1 AS BIT) ELSE CAST(0 AS BIT) END`;
      // As Power BI multiplies: the size from the sum of logarithms (PRODUCT of 1..5 and 2 is
      // 239.99999999999997), a fixed decimal's of the whole number of ten-thousandths it holds;
      // the sign from the negatives counted, 0 when one is 0.
      case 'product': {
        const v = only(x), where = c => `COUNT(CASE WHEN ${c}${f ? ` AND ${f}` : ''} THEN 1 END)`;
        const ln = `LOG(NULLIF(ABS(CAST(${v} AS FLOAT)), 0)${extra.argT === 'decimal' ? ' * 10000' : ''})`;
        const size = extra.argT === 'decimal' ? `EXP(SUM(${ln}) - COUNT(${v}) * LOG(10000))` : `EXP(SUM(${ln}))`;
        return `CASE WHEN COUNT(${v}) = 0 THEN NULL WHEN ${where(`${x} = 0`)} > 0 THEN 0 ELSE (1 - 2 * (${where(`${x} < 0`)} % 2)) * ${size} END`;
      }
      case 'median': return `MEDIAN(${only(x)})`;
      case 'stdev_s': return `STDEV(${only(x)})`;
      case 'stdev_p': return `STDEVP(${only(x)})`;
      case 'var_s': return `VAR(${only(x)})`;
      case 'var_p': return `VARP(${only(x)})`;
      case 'concat': return `STRING_AGG(CAST(${only(`COALESCE(${x}, '')`)} AS VARCHAR(MAX)), ${extra.delim})${extra.order?.length ? ` WITHIN GROUP (ORDER BY ${extra.order.join(', ')})` : ''}`;
      // PERCENTILE.INC is PERCENTILE_CONT, over the column's values (its blanks left out).
      case 'pct_inc':
        if (/^[\d.]+$/.test(String(extra.k).trim())) return `PERCENTILE_CONT(${extra.k}) WITHIN GROUP (ORDER BY ${only(x)})`;
        // falls through: k is not a constant
      // The others as DuckDB's (duckdb.js): the value at rank k(n - 1) + 1 (INC) or k(n + 1)
      // (EXC) of the n values in order, between the two around it. T-SQL has no list: the values
      // are a JSON array (STRING_AGG), which a subquery reads back in order (OPENJSON, numbered).
      // Not an ordered aggregate: Fabric takes no two of them with different orders in one SELECT.
      // A column's blanks are left out (pct_, as STRING_AGG leaves a NULL); an expression's are
      // values (pctx_): written as JSON's null, they count in n and come first.
      case 'pct_exc': case 'pctx_inc': case 'pctx_exc': {
        const inc = fn.endsWith('_inc'), blanks = fn.startsWith('pctx_');
        const item = `CONVERT(VARCHAR(MAX), CAST(${x} AS FLOAT), 3)`;
        const list = `CONCAT('[', STRING_AGG(${only(blanks ? `COALESCE(${item}, 'null')` : item)}, ','), ']')`;
        const k = `COALESCE(${fl(extra.k)}, 0)`;
        const r = inc ? `${k} * (n - 1) + 1` : `${k} * (n + 1)`;
        const range = inc ? 'PERCENTILE.INC: k must lie in 0..1' : 'PERCENTILE.EXC: k must lie in 1/(n + 1)..n/(n + 1)';
        const at = i => `MAX(CASE WHEN rn = ${i} THEN v END)`;
        return `(SELECT CASE WHEN MAX(n) IS NULL THEN NULL
          WHEN MAX(r) < 1 OR MAX(r) > MAX(n) THEN ${this.fn('error', [this.str(`DAX: ${range}`)])}
          WHEN MAX(r) = FLOOR(MAX(r)) THEN ${at('r')}
          ELSE COALESCE(${at('FLOOR(r)')}, 0) + (MAX(r) - FLOOR(MAX(r))) * (${at('FLOOR(r) + 1')} - COALESCE(${at('FLOOR(r)')}, 0)) END
          FROM (SELECT v, rn, n, ${r} AS r FROM (SELECT CAST(value AS FLOAT) AS v, ROW_NUMBER() OVER (ORDER BY CAST(value AS FLOAT)) AS rn,
            COUNT_BIG(*) OVER () AS n FROM OPENJSON(${list})) AS dax_j) AS dax_p)`;
      }
    }
    return super.agg(fn, x);
  }
}

// The arguments of the call whose ( is just before `i`, as trimmed SQL; null when it does not end.
// Strings and quoted names are skipped whole.
function callArgs(sql, i) {
  const args = [];
  let depth = 0, start = i;
  for (; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const end = sql.indexOf(c, i + 1);
      if (end < 0) return null;
      i = end;   // '' and "" inside are two quoted runs back to back, skipped alike
    } else if (c === '(') depth++;
    else if (c === ')') {
      if (!depth--) { args.push(sql.slice(start, i).trim()); return args; }
    } else if (c === ',' && !depth) { args.push(sql.slice(start, i).trim()); start = i + 1; }
  }
  return null;
}

// SQL that is a column of a row or a constant, which bind() names as it is.
const plain = v => /^\w+\.(?:"(?:[^"]|"")*"|\w+)$/.test(v) || /^-?\d+(?:\.\d+)?(?:e[-+]?\d+)?$/i.test(v) || /^N?'(?:[^']|'')*'$/.test(v)
  || /^\(?CAST\((?:NULL|-?\d+(?:\.\d+)?|N?'(?:[^']|'')*') AS [\w(), ]+\)\)?$/i.test(v) || v === 'NULL';
// Whether SQL aggregates (or windows) the rows of the query it is in: outside its subqueries.
// 21! to 170! as Power BI's doubles: n times n - 1 ... times 1, each step rounded.
const FACTS = Array.from({ length: 150 }, (_, i) => { let f = 1; for (let k = i + 21; k >= 1; k--) f *= k; return `WHEN ${i + 21} THEN ${String(f).replace('e+', 'E+')}`; }).join(' ');
const AGG = /\b(?:SUM|COUNT|COUNT_BIG|MIN|MAX|AVG|STRING_AGG|STDEV|STDEVP|VAR|VARP|PRODUCT|MEDIAN|PERCENTILE_CONT|GROUPING)\s*\(|\bOVER\s*\(/i;
function aggregates(sql) {
  let out = '', depth = 0;
  for (let i = 0; i < sql.length; i++) {
    const c = sql[i];
    if (c === "'" || c === '"') {
      const end = sql.indexOf(c, i + 1);
      if (end < 0) break;
      i = end;   // a string or a quoted name: neither aggregates
    } else if (depth) {
      if (c === '(') depth++;
      else if (c === ')') depth--;
    } else if (c === '(' && /^\(\s*SELECT\b/i.test(sql.slice(i, i + 12))) depth = 1;
    else out += c;
  }
  return AGG.test(out);
}

// Whether SQL that starts with ( is that one parenthesis and what it holds.
function closes(s) {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" || c === '"') { i = s.indexOf(c, i + 1); if (i < 0) return false; }
    else if (c === '(') depth++;
    else if (c === ')' && !--depth) return i === s.length - 1;
  }
  return false;
}

function unit(sqlStr) {
  const u = UNIT_SQL[String(sqlStr).replace(/'/g, '').toLowerCase()];
  if (!u) throw new Error(`unknown unit ${sqlStr}`);
  return u;
}

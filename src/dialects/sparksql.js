// Spark SQL dialect (Spark 3.5 / 4.0, tested in CI on LakeSail Sail): plain unnested SQL
// (planSql { unnest: true }) using standard Spark SQL syntax (backtick identifiers, STRING/DOUBLE,
// <=>, TRY_CAST, TRY_DIVIDE, RLIKE, 3-arg REGEXP_REPLACE with $1, DATE_ADD/ADD_MONTHS/LAST_DAY/
// DATEDIFF, RANGE/SEQUENCE/TRANSFORM/AGGREGATE, and native FORMAT via PRINTF/DATE_FORMAT).
import { Dialect, wrapCurrency, wrapResult } from './base.js';
import { KEEP_UPPER } from './arrow.js';
import { polarsMath } from './polars-math.js';
import { LIFT_STATISTICAL, polarsStatisticalSQL, liftPolarsStatistical } from './polars-statistical.js';
import { textKey, textMinMax } from './text-key.js';
import { financialSQL, INLINE_FINANCIAL, DATED_SIMPLE_FINANCIAL, SPARK_DATES, LIFT_FINANCIAL } from './duckdb-financial.js';
import { formatNumber, formatDate, sparkGeneralNumber, sparkGeneralDate } from './sparksql-format.js';

const FINANCIAL = new Set([...INLINE_FINANCIAL, ...DATED_SIMPLE_FINANCIAL, 'VDB', 'COUPDAYBS', 'PRICE', 'YIELD', 'DURATION', 'MDURATION', 'ACCRINT', 'ODDFPRICE', 'ODDFYIELD', 'ODDLPRICE', 'ODDLYIELD', 'XNPV', 'XIRR']);

const UNITS = { day: 'DAY', week: 'WEEK', month: 'MONTH', quarter: 'QUARTER', year: 'YEAR', hour: 'HOUR', minute: 'MINUTE', second: 'SECOND' };
const unit = u => UNITS[String(u).replace(/'/g, '').toLowerCase()] ?? String(u).replace(/'/g, '').toUpperCase();
const fl = x => `CAST(${x} AS DOUBLE)`;
// Whole number rounded half away from zero (Spark ROUND on DOUBLE rounds half away from zero).
const int = v => `CAST(ROUND(CAST(${v} AS DOUBLE), 0) AS BIGINT)`;
const truncInt = v => `CAST(CAST(${v} AS DOUBLE) AS BIGINT)`;
const g15 = v => `CASE WHEN CAST(${v} AS DOUBLE) = 0.0e0 THEN 0.0e0 ELSE SIGNUM(CAST(${v} AS DOUBLE)) * CAST(PRINTF('%.14e', ABS(CAST(${v} AS DOUBLE))) AS DOUBLE) END`;
const daysSinceEpoch = v => `CAST(DATEDIFF(CAST(${v} AS DATE), DATE '1970-01-01') AS BIGINT)`;
const epochSec = v => `CAST(UNIX_MICROS(CAST(${v} AS TIMESTAMP)) AS DOUBLE) / 1000000.0e0`;
const dateSerial = x => `(CAST(UNIX_MICROS(CAST(${x} AS TIMESTAMP)) AS DOUBLE) / 86400000000.0e0 + 25569.0e0)`;
const serialDate = x => `TIMESTAMP_MICROS(CAST(ROUND((CAST(${x} AS DOUBLE) - 25569.0e0) * 86400000000.0e0, 0) AS BIGINT))`;

const FACTS = Array.from({ length: 150 }, (_, i) => { let f = 1; for (let k = i + 21; k >= 1; k--) f *= k; const s = String(f); return `WHEN ${i + 21}L THEN ${/e/i.test(s) ? s.replace('e+', 'E+') : `${s}e0`}`; }).join(' ');
const ERR_FIXED = 'DAX: the result of a conversion or arithmetic operation is too large or too small for a fixed decimal number';
const NONZERO_LIT = /^\(*-?(?:[1-9]\d*(?:\.\d+)?|0\.\d*[1-9]\d*)(?:e[+-]?\d+|L)?\)*$/i;
const CONST_POW10 = /^\(*POWER\s*\(\s*(?:CAST\s*\(\s*)?10(?:L|\.0e0)?(?:\s+AS\s+DOUBLE\s*\))?\s*,\s*-?(?:[0-9]|[1-9]\d|[12]\d\d)L?\s*\)\)*$/i;
const NONNULL_LIT = /^(?:'(?:\\.|[^'])*'|-?\d+(?:\.\d+)?(?:e[+-]?\d+)?L?|TRUE|FALSE|(?:DATE|TIMESTAMP) '[^']*')$/i;
function pow10Exp(bt) {
  let s = bt;
  while (s.startsWith('(') && s.endsWith(')')) {
    let d = 0, ok = true;
    for (let i = 0; i < s.length - 1; i++) {
      if (s[i] === '(') d++;
      else if (s[i] === ')' && --d === 0) { ok = false; break; }
    }
    if (!ok) break;
    s = s.slice(1, -1).trim();
  }
  const m = /^POWER\s*\(\s*(?:CAST\s*\(\s*)?10(?:L|\.0e0)?(?:\s+AS\s+DOUBLE\s*\))?\s*,([\s\S]+)\)$/i.exec(s);
  if (!m) return null;
  let d = 0;
  for (const ch of m[1]) {
    if (ch === '(') d++;
    else if (ch === ')' && --d < 0) return null;
  }
  return d === 0 ? m[1].trim() : null;
}
const safeDiv = (num, den) => `(CASE WHEN ${den} IS NULL OR ${den} = 0.0e0 THEN CAST(NULL AS DOUBLE) ELSE (${num} / CASE WHEN ${den} IS NULL OR ${den} = 0.0e0 THEN 1.0e0 ELSE ${den} END) END)`;
export const SERIES_STEPS = 1000000;

export class SparkSqlDialect extends Dialect {
  name = 'sparksql';
  variantType = true;
  valuesList = true;
  nativeFns = new Set(['unicode', 'exact', 'format_number', 'format_date', 'dax_format_number', 'dax_format_date', 'general_number', 'parse_number', 'parse_datetime', 'checked_currency', 'currency_from_ticks']);
  liftCalls = new Set(['dax_xnpv', 'dax_xirr', ...LIFT_STATISTICAL, ...LIFT_FINANCIAL]);

  materialized = '';
  flatSql = true;
  subqueryInCase = true;
  computesEveryBranch = true;
  seriesBoundsAsSubqueries = true;
  oneAggOrder = true;

  ident(name) { return `\`${String(name).replace(/`/g, '``')}\``; }
  str(v) {
    return `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '\\r')}'`;
  }
  datetime(v) { return `TIMESTAMP ${this.str(/\d:\d/.test(v) ? v : `${v} 00:00:00`)}`; }
  type(t) {
    return { int: 'BIGINT', double: 'DOUBLE', decimal: 'DECIMAL(19,4)', string: 'STRING', bool: 'BOOLEAN', datetime: 'TIMESTAMP', date: 'DATE' }[t];
  }
  nullOf(t) { return this.type(t) ? `CAST(NULL AS ${this.type(t)})` : 'NULL'; }
  literal(v, t) {
    if (v === null) return this.nullOf(t);
    if (Object.is(v, -0)) return t === 'double' ? '(-CAST(0 AS DOUBLE))' : '0L';
    if (typeof v === 'bigint') return `${v}L`;
    if (typeof v === 'number' && t === 'int' && Number.isInteger(v)) return `${v}L`;
    if (typeof v === 'number' && t === 'double' && Number.isFinite(v) && !Number.isInteger(v)) {
      const s = this.num(v);
      return /e/i.test(s) ? s : `${s}e0`;
    }
    // (A whole double past 64 bits is a DECIMAL(19,0) as digits, which Sail reads the other side as: 1E300 a blank.)
    if (t === 'double' && typeof v === 'number' && Math.abs(v) > Number.MAX_SAFE_INTEGER && Number.isFinite(v)) return v.toExponential().replace('e+', 'E');
    return super.literal(v, t);
  }
  // Sail 0.8.0's `a <=> b` drops NULL=NULL rows in some multi-joins, while `IS NOT DISTINCT FROM`
  // falls back to O(N*M) NestedLoopJoinExec. Comparing COALESCE(a, stand) = COALESCE(b, stand) AND
  // (a IS NULL) = (b IS NULL) compiles to O(N) HashJoinExec and stays strictly 2-valued (FALSE,
  // never NULL) when negated or used in CASE/WHERE. When one side is a non-NULL literal, COALESCE(a = b, FALSE)
  // avoids repeating the other operand.
  isNotDistinct(a, b, t) {
    if (NONNULL_LIT.test(String(b).trim()) || NONNULL_LIT.test(String(a).trim())) {
      return `COALESCE(${a} = ${b}, FALSE)`;
    }
    const stand = {
      int: '0L',
      double: '0.0e0',
      decimal: 'CAST(0 AS DECIMAL(19,4))',
      string: "''",
      variant: "''",
      bool: 'FALSE',
      datetime: "TIMESTAMP '1900-01-01 00:00:00'",
      date: "DATE '1900-01-01'",
    }[t];
    if (stand) {
      return `(COALESCE(${a}, ${stand}) = COALESCE(${b}, ${stand}) AND (${a} IS NULL) = (${b} IS NULL))`;
    }
    return `(${a} IS NOT DISTINCT FROM ${b})`;
  }
  limit(n, offset) {
    return `${n != null ? ` LIMIT ${n}` : ''}${offset ? ` OFFSET ${offset}` : ''}`;
  }
  rowNumber() { return 'ROW_NUMBER() OVER (ORDER BY 1)'; }
  windowOrder(terms) { return terms.length ? `ORDER BY ${terms.join(', ')}` : 'ORDER BY 1'; }
  existsSql(rel) { return `(SELECT COUNT(*) > 0 FROM (${rel}) AS _ex)`; }
  nanCompare(cmp, xs, ne) { return `(CASE WHEN ${xs.map(v => `ISNAN(CAST(${v} AS DOUBLE))`).join(' OR ')} THEN ${ne ? 'TRUE' : 'FALSE'} ELSE ${cmp} END)`; }
  operand(sql, from, to) { return from === 'decimal' && to === 'double' ? `CAST(${sql} AS DOUBLE)` : sql; }

  // Spark SQL ANSI mode throws on division by zero, and Sail checks underlying Arrow values even
  // in NULL-masked lanes of NULLIF(..., 0). Replace 0/NULL denominators with 1.0e0 inside the
  // divisor and compute IEEE ±Infinity / NaN via SIGNUM(a) * Infinity (at most 2 copies of a).
  div(a, b) {
    const bt = String(b).trim();
    if (NONZERO_LIT.test(bt) || CONST_POW10.test(bt)) return `(${fl(a)} / ${fl(b)})`;
    const exp = pow10Exp(bt);
    if (exp) {
      return `(${fl(a)} / POWER(10.0e0, GREATEST(COALESCE(CAST(${exp} AS DOUBLE), 0.0e0), -300.0e0)))`;
    }
    const m = /^(?:CAST\s*\(\s*)?NULLIF\((.+),\s*0(?:L|\.0e0)?\)(?:\s+AS\s+DOUBLE\s*\))?$/i.exec(bt);
    if (m) {
      const inner = m[1].trim();
      if (NONZERO_LIT.test(inner) || CONST_POW10.test(inner)) return `(${fl(a)} / ${fl(inner)})`;
      return safeDiv(fl(a), fl(inner));
    }
    const da = fl(a), db = fl(b);
    return `(CASE WHEN ${db} IS NULL THEN CAST(NULL AS DOUBLE) WHEN ${db} = 0.0e0 THEN SIGNUM(${da}) * CAST('Infinity' AS DOUBLE) ELSE (${da} / CASE WHEN ${db} IS NULL OR ${db} = 0.0e0 THEN 1.0e0 ELSE ${db} END) END)`;
  }

  // ANSI-mode runtime error: keep `CASE WHEN when` once (Sail evaluates nested CASE branches
  // eagerly) and reference a single column from `when` to keep the THEN string non-constant and
  // deterministic (immune to empty-batch constant folding and legal inside GROUP BY aggregates).
  err(msg, t = 'double', when) {
    const col = when && /\b_c\d+\b/.exec(when)?.[0];
    const nc = col
      ? `CONCAT(${msg}, CASE WHEN ${col} IS NULL THEN '' ELSE '' END)`
      : `CONCAT(${msg}, LEFT(CAST(SPARK_PARTITION_ID() AS STRING), 0))`;
    const body = when ? `CAST(CASE WHEN ${when} THEN ${nc} END AS BIGINT)` : `CAST(${nc} AS BIGINT)`;
    return this.type(t) ? `CAST(${body} AS ${this.type(t)})` : body;
  }

  cast(sql, t, from) {
    if (from === 'string' && (t === 'datetime' || t === 'date')) {
      return `TRY_CAST(CASE WHEN RLIKE(${sql}, '^[0-9]{4}-[0-9]{2}-[0-9]{2}[ T][0-9]{1,2}:[0-9]{2}$') THEN CONCAT(${sql}, ':00') ELSE ${sql} END AS ${this.type(t)})`;
    }
    if ((from === 'string' || from === 'variant') && ['int', 'double', 'decimal'].includes(t)) return `TRY_CAST(${sql} AS ${this.type(t)})`;
    if (t === 'int' && (from === 'double' || from === 'decimal')) return `CAST(ROUND(CAST(${sql} AS DOUBLE), 0) AS BIGINT)`;
    if (t === 'decimal' && (from === 'double' || from === 'decimal')) return `CAST(ROUND(CAST(${sql} AS DOUBLE), 4) AS DECIMAL(19,4))`;
    if (t === 'decimal' && from === 'int' && !/^-?\d{1,14}L?$/.test(sql)) return wrapCurrency(sql);
    return super.cast(sql, t, from);
  }
  neg(sql, t) { return t === 'decimal' ? wrapCurrency(`(-${sql})`) : `(-${sql})`; }
  // A quotient that is a fixed decimal as a decimal, its sums exact. (TRY_CAST: Sail computes a
  // CASE's branches no row takes, one past the range among them.)
  result(sql, op, t, aggregate) { return t !== 'decimal' ? sql : op === 'div' ? `TRY_CAST(${sql} AS DECIMAL(19,4))` : wrapResult(sql, op, aggregate); }

  text(sql, t) {
    if (t === 'double' || t === 'decimal') return sparkGeneralNumber(sql, t);
    if (t === 'datetime' || t === 'date') return sparkGeneralDate(sql);
    if (t === 'string') return sql;
    if (t === 'bool') return super.text(sql, t);
    return `CAST(${sql} AS STRING)`;
  }

  asciiUpper(sql, v) { return typeof v === 'string' ? this.str(v.replace(/[a-z]+/g, m => m.toUpperCase())) : `TRANSLATE(${sql}, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')`; }
  binaryText = true;
  foldText(sql) { return this.asciiUpper(sql); }
  firstOf(sql, order) { return `SUBSTRING(MIN(CASE WHEN ${sql} IS NOT NULL THEN CONCAT(LPAD(CAST(${order} AS STRING), 19, '0'), ${sql}) END), 20)`; }
  textSortKey(sql) { return textKey(sql, { spark: true }); }
  textMinMax(fn, x, key, e) { return textMinMax((f, v, o) => this.agg(f, v, o), fn, x, key, e, { spark: true }); }

  standard(name, a, nodes) {
    const [x, y, z] = a;
    switch (name) {
      case 'dax_variant': {
        const ft = nodes?.[0]?.t;
        if (ft === 'variant') return x;
        if (ft === 'blank') return 'CAST(NULL AS STRING)';
        if (ft === 'int') return `CAST(${x} AS STRING)`;
        if (ft === 'decimal') return `CAST(CAST(${x} AS DOUBLE) AS STRING)`;
        if (ft === 'double') return `REGEXP_REPLACE(REGEXP_REPLACE(REGEXP_REPLACE(CAST(CAST(${x} AS DOUBLE) AS STRING), '^inf$', '"Infinity"'), '^-inf$', '"-Infinity"'), '^(NaN|-?Infinity)$', '"$1"')`;
        if (ft === 'bool') return `CASE WHEN ${x} THEN 'true' WHEN NOT ${x} THEN 'false' END`;
        if (ft === 'date' || ft === 'datetime') return `REGEXP_REPLACE(CONCAT('"', LEFT(CAST(CAST(${x} AS TIMESTAMP) AS STRING), 19), '"'), ' 00:00:00"$', '"')`;
        return `CONCAT('"', REPLACE(REPLACE(CAST(${x} AS STRING), CHR(92), CONCAT(CHR(92), CHR(92))), '"', CONCAT(CHR(92), '"')), '"')`;
      }
      case 'variant_number': return nodes?.[0]?.t === 'variant' ? `(CASE WHEN SUBSTRING(${x}, 1, 1) BETWEEN '0' AND '9' OR SUBSTRING(${x}, 1, 1) = '-' THEN TRY_CAST(${x} AS DOUBLE) END)` : undefined;
      case 'variant_text': return nodes?.[0]?.t === 'variant' ? `(CASE WHEN SUBSTRING(${x}, 1, 1) = '"' THEN REPLACE(REPLACE(SUBSTRING(${x}, 2, GREATEST(LENGTH(${x}) - 2, 0)), CONCAT(CHR(92), '"'), '"'), CONCAT(CHR(92), CHR(92)), CHR(92)) END)` : undefined;
      case 'strpos': return `CAST(INSTR(${x}, ${y}) AS BIGINT)`;
      case 'extract_dow': return `CAST(DAYOFWEEK(${x}) - 1 AS BIGINT)`;
      case 'make_date': return `MAKE_DATE(${a.map(v => `CAST(${v} AS INT)`).join(', ')})`;
      case 'split_part': return `SPLIT_PART(${x}, ${y}, CAST(GREATEST(${z}, 1) AS INT))`;
      case 'regexp_replace': return `REGEXP_REPLACE(${x}, ${y}, ${z})`;
      case 'trim': if (a.length === 2) return `TRIM(BOTH ${y} FROM ${x})`; break;
      case 'ltrim': return a.length === 2 ? `TRIM(LEADING ${y} FROM ${x})` : `LTRIM(${x})`;
      case 'rtrim': return a.length === 2 ? `TRIM(TRAILING ${y} FROM ${x})` : `TRIM(TRAILING ' ' FROM ${x})`;
      case 'like': return `(${x} LIKE ${y})`;
      case 'regexp_like': return `RLIKE(${x}, ${y})`;
      case 'regexp_extract': return `CASE WHEN RLIKE(${x}, ${y}) THEN REGEXP_EXTRACT(${x}, ${y}, 0) END`;
      case 'regexp_count': return `CAST(LENGTH(REGEXP_REPLACE(${x}, ${y}, 'X')) - LENGTH(REGEXP_REPLACE(${x}, ${y}, '')) AS BIGINT)`;
      case 'trunc': return `(SIGNUM(CAST(${x} AS DOUBLE)) * FLOOR(ABS(CAST(${x} AS DOUBLE))))`;
      case 'mod': return `(CAST(${x} AS BIGINT) % NULLIF(CAST(${y} AS BIGINT), 0L))`;
      case 'date_diff_microsecond': return `(UNIX_MICROS(CAST(${y} AS TIMESTAMP)) - UNIX_MICROS(CAST(${x} AS TIMESTAMP)))`;
      case 'add_microseconds': return `TIMESTAMP_MICROS(UNIX_MICROS(CAST(${x} AS TIMESTAMP)) + CAST(${y} AS BIGINT))`;
      case 'idiv': return `(CAST(${x} AS BIGINT) DIV NULLIF(CAST(${y} AS BIGINT), 0L))`;
    }
  }

  series(start, end, step, t) {
    const constant = v => /^\(*-?[\d.]+\)*$|^(DATE|TIMESTAMP) '[^']*'$/.test(String(v).trim());
    if (![start, end, step].every(constant)) {
      const n = t === 'datetime' ? `CAST(DATEDIFF(CAST(${end} AS DATE), CAST(${start} AS DATE)) AS BIGINT) DIV NULLIF(${int(step)}, 0L)` : `CAST(FLOOR(CAST((${end}) - (${start}) AS DOUBLE) / NULLIF(CAST(${step} AS DOUBLE), 0.0e0)) AS BIGINT)`;
      const v = t === 'datetime' ? `CAST(DATE_ADD(CAST(${start} AS DATE), CAST(id * ${int(step)} AS INT)) AS TIMESTAMP)` : `(${start} + ${step} * id)`;
      return `(SELECT ${v} AS v FROM RANGE(0, ${SERIES_STEPS + 1}) WHERE id <= ${n})`;
    }
    if (t === 'datetime') {
      const n = `CAST(DATEDIFF(CAST(${end} AS DATE), CAST(${start} AS DATE)) AS BIGINT) DIV NULLIF(${int(step)}, 0L)`;
      return `(SELECT CAST(DATE_ADD(CAST(${start} AS DATE), CAST(id * ${int(step)} AS INT)) AS TIMESTAMP) AS v FROM RANGE(0, ${SERIES_STEPS + 1}) WHERE id <= ${n})`;
    }
    if (t === 'int') {
      return `(SELECT id AS v FROM RANGE(CAST(${start} AS BIGINT), CAST(${end} AS BIGINT) + 1, CAST(${step} AS BIGINT)))`;
    }
    return `(SELECT (${start} + ${step} * id) AS v FROM RANGE(0, CAST(FLOOR(CAST((${end}) - (${start}) AS DOUBLE) / (${step})) AS BIGINT) + 1))`;
  }

  liftCall(name, args, src, rid, alias, addCte, rawArgs = []) {
    if (LIFT_FINANCIAL.has(name)) {
      return financialSQL(name, args, rawArgs, { inline: true, fns: FINANCIAL, dates: SPARK_DATES, lift: { src, rid, alias, addCte } });
    }
    if (name !== 'dax_xnpv' && name !== 'dax_xirr') return liftPolarsStatistical(name, args, src, rid, alias, addCte, { spark: true });
    const [flows, rate, alt] = args;
    const f0 = alias('x'), f1 = alias('x'), res = alias('x');
    if (name === 'dax_xnpv') {
      addCte({ name: f0, sql: `SELECT ${rid}, rr, TRY_CAST(NULLIF(SPLIT_PART(f, '|', 1), '') AS DOUBLE) AS amount, TRY_CAST(NULLIF(SPLIT_PART(f, '|', 2), '') AS DATE) AS dt FROM (SELECT ${rid}, CAST(${rate} AS DOUBLE) AS rr, EXPLODE(SPLIT(${flows}, ',')) AS f FROM ${src}) AS u` });
      addCte({ name: f1, sql: `SELECT *, MIN(dt) OVER (PARTITION BY ${rid}) AS first_dt FROM ${f0} WHERE amount IS NOT NULL AND dt IS NOT NULL` });
      addCte({ name: res, sql: `SELECT ${rid}, CASE WHEN MAX(rr) > -1.0e0 THEN SUM(amount / POW(1.0e0 + rr, CAST(DATEDIFF(dt, first_dt) AS DOUBLE) / 365.0e0)) ELSE CAST('NaN' AS DOUBLE) END AS val FROM ${f1} GROUP BY ${rid}` });
      return { cte: res, col: 'val', recursive: false };
    }
    const s0 = alias('x'), flC = alias('x'), fjb = alias('x'), b0 = alias('x'), b1 = alias('x'), b2 = alias('x'), b3 = alias('x'), b4g = alias('x'), b4k = alias('x'), b4 = alias('x');
    const fail = alt === undefined ? "CAST('NaN' AS DOUBLE)" : `CAST(${alt} AS DOUBLE)`;
    addCte({ name: s0, sql: `SELECT ${rid}, CAST(${rate} AS DOUBLE) AS rr, ${fail} AS fail, ${flows} AS flows FROM ${src}` });
    addCte({ name: f0, sql: `SELECT ${rid}, rr, TRY_CAST(NULLIF(SPLIT_PART(f, '|', 1), '') AS DOUBLE) AS amount, TRY_CAST(NULLIF(SPLIT_PART(f, '|', 2), '') AS DATE) AS dt FROM (SELECT ${rid}, rr, EXPLODE(SPLIT(flows, ',')) AS f FROM ${s0} WHERE flows IS NOT NULL) AS u` });
    addCte({ name: flC, sql: `SELECT ${rid}, rr, amount, CAST(DATEDIFF(dt, MIN(dt) OVER (PARTITION BY ${rid})) AS DOUBLE) / 365.0e0 AS yrs, dt = MIN(dt) OVER (PARTITION BY ${rid}) AS is_first FROM ${f0} WHERE amount IS NOT NULL AND dt IS NOT NULL` });
    addCte({ name: f1, sql: `SELECT ${rid}, 1.0e0 + MAX(rr) AS v0, ABS(SUM(CASE WHEN is_first THEN amount ELSE 0.0e0 END)) AS s0, SUM(amount * POW(1.0e0 + rr, -yrs)) >= 0.0e0 AS up FROM ${flC} GROUP BY ${rid} HAVING MAX(rr) > -1.0e0 AND MIN(amount) < 0.0e0 AND MAX(amount) > 0.0e0` });
    addCte({ name: fjb, sql: `SELECT ${rid}, MIN(j) AS jb FROM (SELECT a.${rid}, gs.id AS j, a.up, SUM(b.amount * POW(CASE WHEN a.up THEN a.v0 * POW(2.0e0, gs.id) ELSE a.v0 / POW(2.0e0, gs.id) END, -b.yrs)) AS fv FROM ${f1} AS a JOIN ${flC} AS b ON a.${rid} = b.${rid} CROSS JOIN RANGE(1, 64) AS gs GROUP BY a.${rid}, gs.id, a.up) AS s WHERE (up AND fv < 0.0e0) OR (NOT up AND fv >= 0.0e0) GROUP BY ${rid}` });
    addCte({ name: b0, sql: `SELECT a.${rid}, a.up, a.s0, CASE WHEN a.up THEN a.v0 * POW(2.0e0, b.jb - 1) ELSE a.v0 / POW(2.0e0, b.jb) END AS lo, CASE WHEN a.up THEN a.v0 * POW(2.0e0, b.jb) ELSE a.v0 / POW(2.0e0, b.jb - 1) END AS hi FROM ${f1} AS a JOIN ${fjb} AS b ON a.${rid} = b.${rid}` });
    const step = (prev, next, w) => addCte({ name: next, sql: `SELECT ${rid}, MAX(up) AS up, MAX(s0) AS s0, MAX(lo) + COALESCE(MAX(CASE WHEN fv >= 0.0e0 THEN k END), 0) * (MAX(hi) - MAX(lo)) / ${w}.0e0 AS lo, MAX(lo) + (COALESCE(MAX(CASE WHEN fv >= 0.0e0 THEN k END), 0) + 1) * (MAX(hi) - MAX(lo)) / ${w}.0e0 AS hi FROM (SELECT a.${rid}, a.up, a.s0, a.lo, a.hi, gs.id AS k, SUM(b.amount * POW(a.lo + gs.id * (a.hi - a.lo) / ${w}.0e0, -b.yrs)) AS fv FROM ${prev} AS a JOIN ${flC} AS b ON a.${rid} = b.${rid} CROSS JOIN RANGE(1, ${w}) AS gs GROUP BY a.${rid}, a.up, a.s0, a.lo, a.hi, gs.id) AS s GROUP BY ${rid}` });
    step(b0, b1, 256); step(b1, b2, 256); step(b2, b3, 16);
    addCte({ name: b4g, sql: `SELECT a.${rid}, a.up, a.s0, a.lo, a.hi, gs.id AS k, SUM(b.amount * POW(a.lo + gs.id * (a.hi - a.lo) / 1024.0e0, -b.yrs)) AS fv FROM ${b3} AS a JOIN ${flC} AS b ON a.${rid} = b.${rid} CROSS JOIN RANGE(0, 1024) AS gs GROUP BY a.${rid}, a.up, a.s0, a.lo, a.hi, gs.id` });
    addCte({ name: b4k, sql: `SELECT ${rid}, COALESCE(MAX(CASE WHEN fv >= 0.0e0 THEN k END), 0) AS ks FROM ${b4g} GROUP BY ${rid}` });
    addCte({ name: b4, sql: `SELECT ${rid}, v FROM (SELECT g.${rid}, CASE WHEN g.up THEN g.lo + ((k.ks DIV CAST(POW(2, 10 - s.id) AS BIGINT)) * CAST(POW(2, 10 - s.id) AS BIGINT) + CAST(POW(2, 10 - s.id) AS BIGINT)) * (g.hi - g.lo) / 1024.0e0 ELSE g.lo + ((k.ks DIV CAST(POW(2, 10 - s.id) AS BIGINT)) * CAST(POW(2, 10 - s.id) AS BIGINT)) * (g.hi - g.lo) / 1024.0e0 END AS v, ROW_NUMBER() OVER (PARTITION BY g.${rid} ORDER BY CASE WHEN (CAST(POW(2, 10 - s.id) AS DOUBLE) * (g.hi - g.lo) / 1024.0e0) < 1e-8 * GREATEST(1.0e0, g.lo + ((k.ks DIV CAST(POW(2, 10 - s.id) AS BIGINT)) * CAST(POW(2, 10 - s.id) AS BIGINT)) * (g.hi - g.lo) / 1024.0e0) AND ABS(g.fv) < 1e-8 * g.s0 THEN 0 ELSE 1 END, s.id) AS rn FROM ${b4g} AS g JOIN ${b4k} AS k ON g.${rid} = k.${rid} CROSS JOIN RANGE(1, 11) AS s WHERE g.k = (k.ks DIV CAST(POW(2, 10 - s.id) AS BIGINT)) * CAST(POW(2, 10 - s.id) AS BIGINT)) AS t WHERE rn = 1` });
    addCte({ name: res, sql: `SELECT a.${rid}, COALESCE(b.v - 1.0e0, a.fail) AS val FROM ${s0} AS a LEFT JOIN ${b4} AS b ON a.${rid} = b.${rid}` });
    return { cte: res, col: 'val', recursive: false };
  }

  parseNumber(x) {
    const t = `TRIM(${x})`;
    const s = `REPLACE(REPLACE(${t}, ',', ''), '$', '')`;
    const isNeg = `(LEFT(${s}, 1) = '(' AND RIGHT(${s}, 1) = ')')`;
    const inner = `CASE WHEN ${isNeg} THEN SUBSTRING(${s}, 2, GREATEST(LENGTH(${s}) - 2, 0)) ELSE ${s} END`;
    const num = `TRY_CAST(${inner} AS DOUBLE)`;
    const d = this.parseDatetime(t);
    const serial = dateSerial(d);
    const h = `TRY_CAST(SPLIT_PART(${t}, ':', 1) AS INT)`, m = `TRY_CAST(SPLIT_PART(SPLIT_PART(${t}, ':', 2), ' ', 1) AS INT)`;
    const sec = `COALESCE(TRY_CAST(SPLIT_PART(SPLIT_PART(${t}, ':', 3), ' ', 1) AS INT), 0)`;
    const pm = `RLIKE(${t}, '[Pp][Mm]$')`, am = `RLIKE(${t}, '[Aa][Mm]$')`;
    const hr = `CASE WHEN ${pm} AND ${h} < 12 THEN ${h} + 12 WHEN ${am} AND ${h} = 12 THEN 0 ELSE ${h} END`;
    const tm = `(CAST(${hr} * 3600 + ${m} * 60 + ${sec} AS DOUBLE) / 86400.0e0)`;
    return `CASE WHEN ${x} IS NULL THEN NULL WHEN ${num} IS NOT NULL THEN CASE WHEN ${isNeg} THEN -(${num}) ELSE ${num} END WHEN RLIKE(${t}, '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$|^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$') THEN ${serial} WHEN RLIKE(${t}, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})? ?([AaPp][Mm])?$') THEN ${tm} END`;
  }

  parseDatetime(x) {
    const t = `TRIM(${x})`;
    const pad2 = s => `LPAD(${s}, 2, '0')`;
    const mon = s => `(CASE LOWER(LEFT(${s}, 3)) WHEN 'jan' THEN '01' WHEN 'feb' THEN '02' WHEN 'mar' THEN '03' WHEN 'apr' THEN '04' WHEN 'may' THEN '05' WHEN 'jun' THEN '06' WHEN 'jul' THEN '07' WHEN 'aug' THEN '08' WHEN 'sep' THEN '09' WHEN 'oct' THEN '10' WHEN 'nov' THEN '11' WHEN 'dec' THEN '12' END)`;
    const dpart = `SPLIT_PART(${t}, ' ', 1)`, rest = `CASE WHEN INSTR(${t}, ' ') > 0 THEN SUBSTRING(${t}, INSTR(${t}, ' ')) ELSE '' END`;
    const y4 = `CASE WHEN LENGTH(SPLIT_PART(${dpart}, '/', 3)) = 2 THEN CONCAT(CASE WHEN TRY_CAST(SPLIT_PART(${dpart}, '/', 3) AS INT) < 50 THEN '20' ELSE '19' END, SPLIT_PART(${dpart}, '/', 3)) ELSE SPLIT_PART(${dpart}, '/', 3) END`;
    const mdy = `CASE WHEN RLIKE(${t}, '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2,4}($| )') THEN CONCAT(${y4}, '-', ${pad2(`SPLIT_PART(${dpart}, '/', 1)`)}, '-', ${pad2(`SPLIT_PART(${dpart}, '/', 2)`)}, ${rest}) END`;
    const ymdS = `CASE WHEN RLIKE(${t}, '^[0-9]{4}/[0-9]{1,2}/[0-9]{1,2}($| )') THEN CONCAT(SPLIT_PART(${dpart}, '/', 1), '-', ${pad2(`SPLIT_PART(${dpart}, '/', 2)`)}, '-', ${pad2(`SPLIT_PART(${dpart}, '/', 3)`)}, ${rest}) END`;
    const iso = `CASE WHEN RLIKE(${t}, '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}($|[ T])') THEN CONCAT(SPLIT_PART(${dpart}, '-', 1), '-', ${pad2(`SPLIT_PART(${dpart}, '-', 2)`)}, '-', ${pad2(`SPLIT_PART(${dpart}, '-', 3)`)}, ${rest}) END`;
    const monDY = `CASE WHEN RLIKE(${t}, '^[A-Za-z]{3,9} [0-9]{1,2},? [0-9]{4}($| )') THEN CONCAT(SPLIT_PART(REPLACE(${t}, ',', ''), ' ', 3), '-', ${mon(`SPLIT_PART(${t}, ' ', 1)`)}, '-', ${pad2(`SPLIT_PART(REPLACE(${t}, ',', ''), ' ', 2)`)}) END`;
    const dMonY = `CASE WHEN RLIKE(${t}, '^[0-9]{1,2}[- ][A-Za-z]{3,9}[- ][0-9]{4}$') THEN CONCAT(SPLIT_PART(REPLACE(${t}, '-', ' '), ' ', 3), '-', ${mon(`SPLIT_PART(REPLACE(${t}, '-', ' '), ' ', 2)`)}, '-', ${pad2(`SPLIT_PART(REPLACE(${t}, '-', ' '), ' ', 1)`)}) END`;
    const monY = `CASE WHEN RLIKE(${t}, '^[A-Za-z]{3,9} [0-9]{4}$') THEN CONCAT(SPLIT_PART(${t}, ' ', 2), '-', ${mon(`SPLIT_PART(${t}, ' ', 1)`)}, '-01') END`;
    const norm = `COALESCE(${mdy}, ${ymdS}, ${iso}, ${monDY}, ${dMonY}, ${monY}, ${t})`;
    const withSec = `CASE WHEN RLIKE(${norm}, '^[0-9]{4}-[0-9]{2}-[0-9]{2}[ T][0-9]{1,2}:[0-9]{2}$') THEN CONCAT(${norm}, ':00') ELSE ${norm} END`;
    return `CASE WHEN RLIKE(${t}, '^[0-9]+$') THEN CAST(NULL AS TIMESTAMP) WHEN RLIKE(${t}, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?( ?[AaPp][Mm])?$') THEN TIMESTAMP '1899-12-30 00:00:00' ELSE TRY_CAST(${withSec} AS TIMESTAMP) END`;
  }

  networkdays(name, [x, y, z, h]) {
    const day = v => `CAST(DATEDIFF(CAST(COALESCE(${v}, DATE '1899-12-30') AS DATE), DATE '1970-01-01') AS BIGINT)`;
    const w = z ? int(z) : '1';
    const iso = n => `((((${n}) % 7) + 10) % 7 + 1)`;
    const bad = `NOT (${w} BETWEEN 1 AND 7 OR ${w} BETWEEN 11 AND 17)`;
    const work = n => `CASE WHEN ${w} BETWEEN 1 AND 7 THEN CASE WHEN (${iso(n)} + 8 - ${w}) % 7 NOT IN (0, 6) THEN 1 ELSE 0 END
      WHEN ${w} BETWEEN 11 AND 17 THEN CASE WHEN ${iso(n)} % 7 <> ${w} - 11 THEN 1 ELSE 0 END ELSE ${this.err("'DAX: invalid weekend code'", 'int', bad)} END`;
    const s = day(x), e = day(y), lo = `LEAST(${s}, ${e})`;
    if (name === 'dax_holiday_workday') return `(${day(h)} BETWEEN ${lo} AND GREATEST(${s}, ${e}) AND ${work(day(h))} = 1)`;
    const d = `(ABS(${e} - ${s}) + 1)`;
    const week = `CASE WHEN ${w} BETWEEN 1 AND 7 THEN 5 WHEN ${w} BETWEEN 11 AND 17 THEN 6 ELSE ${this.err("'DAX: invalid weekend code'", 'int', bad)} END`;
    const rem = Array.from({ length: 7 }, (_, i) => `CASE WHEN ${i} < ${d} % 7 THEN ${work(`${lo} + ${i}`)} ELSE 0 END`).join(' + ');
    return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE CAST(CASE WHEN ${s} > ${e} THEN -1 ELSE 1 END * ((CAST(${d} AS BIGINT) DIV 7) * (${week}) + ${rem} - COALESCE(${h ?? '0'}, 0)) AS BIGINT) END`;
  }

  gcdLcm(name, x, y) {
    // Euclidean GCD via 64-step Spark AGGREGATE over SEQUENCE(1, 64), no recursive CTE needed.
    const a = `ABS(CAST(${x} AS BIGINT))`, b = `ABS(CAST(${y} AS BIGINT))`;
    const g = `AGGREGATE(SEQUENCE(1, 64), NAMED_STRUCT('a', ${a}, 'b', ${b}), (s, i) -> CASE WHEN s.b = 0 THEN s ELSE NAMED_STRUCT('a', s.b, 'b', s.a % s.b) END).a`;
    if (name === 'dax_gcd') return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE ${g} END`;
    return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL WHEN ${a} = 0 OR ${b} = 0 THEN CAST(0 AS BIGINT) ELSE (${a} DIV ${g}) * ${b} END`;
  }

  fn(name, a, nodes = []) {
    const TEXT = { left: [0], right: [0], mid: [0], len: [0], upper: [0], lower: [0], trim: [0], trim_ends: [0], substitute: [0, 1, 2], replace: [0, 3],
      search: [0, 1], find: [0, 1], rept: [0], exact: [0, 1], unicode: [0], containsstring: [0, 1], containsstringexact: [0, 1],
      pathlength: [0], pathitem: [0], pathitemreverse: [0], pathcontains: [0, 1] };
    if (TEXT[name]) a = a.map((v, i) => (TEXT[name].includes(i) && nodes[i] && nodes[i].t !== 'string' && nodes[i].t !== 'blank' ? this.text(v, nodes[i].t) : v));
    const [x, y, z, w] = a;

    if (name === 'format_number') return formatNumber(x, JSON.parse(nodes[1].v), nodes[0]?.t);
    if (name === 'dax_format_number') return formatNumber(x, JSON.parse(nodes[1].v), nodes[0]?.t, nodes[2]?.v);
    if (name === 'format_date') return formatDate(x, JSON.parse(nodes[1].v));
    if (name === 'dax_format_date') return formatDate(x, JSON.parse(nodes[1].v), nodes[2]?.v);
    if (name === 'general_number') return sparkGeneralNumber(x, nodes[0]?.t);
    if (name === 'parse_number') return this.parseNumber(x);
    if (name === 'parse_datetime') return this.parseDatetime(x);
    if (name === 'dax_gcd' || name === 'dax_lcm') return this.gcdLcm(name, x, y);
    if (name === 'dax_rand') return 'RAND()';
    if (name === 'dax_randbetween') return `CAST(FLOOR(RAND() * (${y} - ${x} + 1)) + ${x} AS BIGINT)`;
    if (name === 'dax_networkdays' || name === 'dax_holiday_workday') return this.networkdays(name, a);
    if (name === 'dax_hash') {
      const h = `MD5(CONCAT(${a.map((v, i) => {
        const t = nodes[i]?.t ?? 'variant';
        const s = t === 'string' ? `TRIM(TRAILING ' ' FROM LOWER(${v}))` : `CAST(${v} AS STRING)`;
        return `${this.str(t)}, CASE WHEN ${v} IS NULL THEN 'n' ELSE CONCAT('v', ${s}) END`;
      }).join(', CHR(31), ')}))`;
      return `(${Array.from({ length: 15 }, (_, i) => `(CAST(INSTR('0123456789abcdef', SUBSTRING(${h}, ${i + 1}, 1)) - 1 AS BIGINT) * ${16n ** BigInt(14 - i)})`).join(' + ')})`;
    }
    if (name.startsWith('dax_')) {
      const m = polarsMath(name, a, { spark: true })
        ?? polarsStatisticalSQL(name, a, { spark: true })
        ?? financialSQL(name, a, nodes, { inline: true, fns: FINANCIAL, dates: SPARK_DATES });
      if (m != null) return m;
    }

    switch (name) {
      case 'isblank': return `(${x} IS NULL)`;
      case 'isnan': return `ISNAN(CAST(${x} AS DOUBLE))`;
      case 'coalesce': return `COALESCE(${a.join(', ')})`;
      case 'greatest': return `GREATEST(${a.join(', ')})`;
      case 'least': return `LEAST(${a.join(', ')})`;
      case 'divide': return a.length === 2 ? safeDiv(fl(x), fl(y))
        : `CASE WHEN COALESCE(${fl(y)}, 0.0e0) = 0.0e0 THEN ${z} ELSE ${safeDiv(fl(x), fl(y))} END`;
      case 'cydiv': case 'cydivide': {
        const n = `CAST(ROUND(CAST(${x} AS DECIMAL(38,4)) * 10000, 0) AS DECIMAL(38,0))`, d = `CAST(${y} AS DECIMAL(38,0))`;
        const zero = name === 'cydiv' ? `CASE WHEN ${n} > 0 THEN CAST('Infinity' AS DOUBLE) WHEN ${n} < 0 THEN CAST('-Infinity' AS DOUBLE) END` : z ?? 'NULL';
        return `CASE WHEN COALESCE(${y}, 0) = 0 THEN ${zero}
          ELSE CAST(SIGNUM(${n}) * SIGNUM(${d}) * FLOOR((2 * ABS(${n}) + ABS(${d})) / NULLIF(2 * ABS(${d}), 0)) / 10000 AS DECIMAL(19,4)) END`;
      }
      case 'iseven': return `(${truncInt(x)} % 2L = 0L)`;
      case 'isodd': return `(${truncInt(x)} % 2L <> 0L)`;
      case 'error': return this.err(x);
      case 'row': return `STRUCT(${a.join(', ')})`;
      // math
      case 'abs': case 'sqrt': case 'exp': case 'ln': case 'log10': return `${name.toUpperCase()}(${x})`;
      case 'sign': return `SIGNUM(${x})`;
      case 'gcd': case 'lcm': return this.gcdLcm(`dax_${name}`, x, y);
      case 'log': return `(LN(${x}) / NULLIF(LN(${y}), 0.0e0))`;
      case 'power': return `POWER(${fl(x)}, ${y})`;
      case 'mod': return `(${x} - ${y} * FLOOR(${fl(x)} / NULLIF(${fl(y)}, 0.0e0)))`;
      case 'quotient': return `CAST(${fl(x)} / NULLIF(${fl(y)}, 0.0e0) AS BIGINT)`;
      case 'round': {
        const n = nodes[1];
        if (n?.k === 'lit' && Number.isInteger(n.v)) return `ROUND(CAST(${x} AS DOUBLE), ${n.v})`;
        return `(ROUND(CAST(${x} AS DOUBLE) * POWER(10.0e0, ${y}), 0) / POWER(10.0e0, ${y}))`;
      }
      case 'checked_currency': return x;   // result() wrapped the product
      case 'currency_from_ticks': return `(${x} * 0.0001)`;
      case 'currency': return `CASE WHEN ABS(${x}) >= 922337203685477.5808 THEN ${this.err(this.str(ERR_FIXED), 'decimal', `ABS(${x}) >= 922337203685477.5808`)}
        ELSE CAST(ROUND(CAST(${x} AS DECIMAL(38,10)), 4) AS DECIMAL(19,4)) END`;
      case 'roundup': return `(SIGNUM(${x}) * CEIL(${g15(`ABS(${x}) * POWER(10.0e0, ${y})`)}) / POWER(10.0e0, ${y}))`;
      case 'rounddown': case 'trunc': return `(CAST(${g15(`(${x}) * POWER(10.0e0, ${y})`)} AS BIGINT) / POWER(10.0e0, ${y}))`;
      case 'int': return `CAST(FLOOR(${x}) AS BIGINT)`;
      case 'ceiling': return y ? `(CEIL(${g15(`${fl(x)} / NULLIF(${fl(y)}, 0.0e0)`)}) * ${y})` : `CEIL(${x})`;
      case 'floor': return y ? `(FLOOR(${g15(`${fl(x)} / NULLIF(${fl(y)}, 0.0e0)`)}) * ${y})` : `FLOOR(${x})`;
      case 'mround': return `(ROUND(${g15(`${fl(x)} / NULLIF(${fl(y)}, 0.0e0)`)}, 0) * ${y})`;
      case 'rand': return 'RAND()';
      case 'randbetween': return `CAST(FLOOR(RAND() * (${y} - ${x} + 1)) + ${x} AS BIGINT)`;
      case 'fact': return `CASE WHEN ${x} <= 20 THEN CAST(${this.factTable(x)} AS DOUBLE) ELSE CASE CAST(${x} AS BIGINT) ${FACTS} END END`;
      case 'even': return `CAST(SIGNUM(${x}) * CEIL(ABS(${fl(x)}) / 2.0e0) * 2 AS BIGINT)`;
      case 'odd': return `CAST(SIGNUM(${x}) * (CEIL((ABS(${fl(x)}) + 1.0e0) / 2.0e0) * 2 - 1) AS BIGINT)`;
      case 'value': return fl(x);
      case 'cast': return this.cast(x, JSON.parse(y.replace(/^'|'$/g, '"')));
      // text
      case 'left': return `LEFT(${x}, CAST(${y ? int(y) : 1} AS INT))`;
      case 'right': return `RIGHT(${x}, CAST(${y ? int(y) : 1} AS INT))`;
      case 'mid': return `SUBSTRING(${x}, CAST(${int(y)} AS INT), CAST(${int(z)} AS INT))`;
      case 'len': return `CAST(LENGTH(${x}) + LENGTH(REGEXP_REPLACE(${x}, '[^\\\\x{10000}-\\\\x{10FFFF}]', '')) AS BIGINT)`;
      case 'upper': {
        const keep = [...KEEP_UPPER, 'ŉ', 'ǰ', 'ẖ', 'ẗ', 'ẘ', 'ẙ', 'ẚ'], marks = keep.map((_, i) => String.fromCharCode(0xE000 + i)).join('');
        return `TRANSLATE(UPPER(TRANSLATE(${x}, '${keep.join('')}', '${marks}')), '${marks}', '${keep.join('')}')`;
      }
      case 'lower': return `LOWER(REPLACE(REPLACE(${x}, 'Σ', 'σ'), 'İ', 'i'))`;
      case 'trim': return `REGEXP_REPLACE(TRIM(${x}), ' {2,}', ' ')`;
      case 'trim_ends': return `TRIM(${x})`;
      case 'substitute': {
        if (w === undefined) return `REPLACE(${x}, ${y}, ${z})`;
        const n = int(w);
        const parts = `SPLIT(${x}, REGEXP_REPLACE(${y}, '([\\\\^$.*+?()\\[\\]{}|])', '\\\\$1'))`;
        return `CASE WHEN ${n} < 1 THEN ${this.err(this.str('DAX: SUBSTITUTE: the instance number must be 1 or more'), 'string', `${n} < 1`)}
          WHEN ${y} = '' OR ${n} >= SIZE(${parts}) THEN ${x}
          ELSE CONCAT(ARRAY_JOIN(SLICE(${parts}, 1, CAST(${n} AS INT)), ${y}), ${z}, ARRAY_JOIN(SLICE(${parts}, CAST(${n} AS INT) + 1, SIZE(${parts})), ${y})) END`;
      }
      case 'replace': return `CONCAT(LEFT(${x}, CAST(GREATEST(${int(y)} - 1, 0) AS INT)), ${w}, SUBSTRING(${x}, CAST(${int(`${y} + ${z}`)} AS INT)))`;
      case 'search': case 'find': {
        const low = s => (name === 'search' ? `LOWER(${s})` : s);
        const z1 = int(z);
        const pos = `CAST(INSTR(${low(`SUBSTRING(COALESCE(${y}, ''), CAST(${z1} AS INT))`)}, ${low(`COALESCE(${x}, '')`)}) AS BIGINT)`;
        return `CASE WHEN ${pos} = 0L THEN ${w} ELSE ${pos} + ${z1} - 1L END`;
      }
      case 'rept': return `REPEAT(${x}, CAST(${int(y)} AS INT))`;
      case 'exact': return `(COALESCE(${x}, '') = COALESCE(${y}, ''))`;
      case 'unichar': return `CHR(CAST(${int(x)} AS INT))`;
      case 'unicode': return `CAST(NULLIF(ASCII(${x}), 0) AS BIGINT)`;
      case 'containsstring': return `(INSTR(LOWER(COALESCE(${x}, '')), LOWER(COALESCE(${y}, ''))) > 0)`;
      case 'containsstringexact': return `(INSTR(COALESCE(${x}, ''), COALESCE(${y}, '')) > 0)`;
      case 'pathlength': return `CAST(CASE WHEN ${x} = '' THEN 0 ELSE SIZE(SPLIT(${x}, '\\\\|')) END AS BIGINT)`;
      case 'pathitem': return `CASE WHEN ${y} >= 1 THEN TRY_ELEMENT_AT(SPLIT(NULLIF(${x}, ''), '\\\\|'), CAST(${y} AS INT)) END`;
      case 'pathitemreverse': return `CASE WHEN ${y} >= 1 THEN TRY_ELEMENT_AT(SPLIT(NULLIF(${x}, ''), '\\\\|'), SIZE(SPLIT(NULLIF(${x}, ''), '\\\\|')) + 1 - CAST(${y} AS INT)) END`;
      case 'pathcontains': return `COALESCE(ARRAY_CONTAINS(SPLIT(NULLIF(${x}, ''), '\\\\|'), ${y}), FALSE)`;
      case 'combinevalues': return `CONCAT_WS(${x}, ${a.slice(1).map((v, i) => `COALESCE(${nodes[i + 1] ? this.text(v, nodes[i + 1].t) : `CAST(${v} AS STRING)`}, '')`).join(', ')})`;
      case 'date_serial': return dateSerial(x);
      case 'serial_date': return serialDate(x);
      // dates (DAX dates are datetime / TIMESTAMP so DATE and TIMESTAMP never mix in UNION/CASE)
      case 'date': return `CAST(DATE_ADD(ADD_MONTHS(MAKE_DATE(CAST(${int(x)} AS INT), 1, 1), CAST(${int(y)} - 1 AS INT)), CAST(${int(z)} - 1 AS INT)) AS TIMESTAMP)`;
      case 'time': return `TIMESTAMP_MICROS(UNIX_MICROS(TIMESTAMP '1899-12-30 00:00:00') + CAST(ROUND(MOD(CAST(${x} AS DOUBLE) * 3600.0e0 + CAST(${y} AS DOUBLE) * 60.0e0 + CAST(${z} AS DOUBLE), 86400.0e0) * 1000000.0e0, 0) AS BIGINT))`;
      case 'add_datetimes': {
        const z0 = "TIMESTAMP '1899-12-30 00:00:00'", T = v => `COALESCE(CAST(${v} AS TIMESTAMP), ${z0})`;
        return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE TIMESTAMP_MICROS(UNIX_MICROS(${T(x)}) + UNIX_MICROS(${T(y)}) - UNIX_MICROS(${z0})) END`;
      }
      case 'year': return `CAST(YEAR(${x}) AS BIGINT)`;
      case 'month': return `CAST(MONTH(${x}) AS BIGINT)`;
      case 'day': return `CAST(DAY(${x}) AS BIGINT)`;
      case 'hour': return `CAST(HOUR(${x}) AS BIGINT)`;
      case 'minute': return `CAST(MINUTE(${x}) AS BIGINT)`;
      case 'second': return `CAST(SECOND(${x}) AS BIGINT)`;
      case 'quarter': return `CAST(QUARTER(${x}) AS BIGINT)`;
      case 'weekday': {
        const iso = `CAST((DAYOFWEEK(${x}) + 5) % 7 + 1 AS BIGINT)`;
        return `CASE ${int(y)} WHEN 2L THEN ${iso} WHEN 3L THEN ${iso} - 1L ELSE CAST(DAYOFWEEK(${x}) AS BIGINT) END`;
      }
      case 'weeknum': {
        const jan1 = `MAKE_DATE(YEAR(${x}), 1, 1)`;
        const isoJan1 = `((DAYOFWEEK(${jan1}) + 5) % 7 + 1)`;
        return `CASE WHEN ${int(y)} = 21 THEN CAST(WEEKOFYEAR(${x}) AS BIGINT)
          WHEN ${int(y)} = 2 THEN CAST(FLOOR((DAYOFYEAR(${x}) - 1 + ${isoJan1} - 1) / 7.0e0) + 1 AS BIGINT)
          ELSE CAST(FLOOR((DAYOFYEAR(${x}) - 1 + DAYOFWEEK(${jan1}) - 1) / 7.0e0) + 1 AS BIGINT) END`;
      }
      case 'eomonth': return `CAST(LAST_DAY(ADD_MONTHS(CAST(${x} AS DATE), CAST(${int(y)} AS INT))) AS TIMESTAMP)`;
      case 'add_interval': {
        const u = unit(z);
        const asDate = v => `CAST(${v} AS TIMESTAMP)`;
        // (A constant number of them as it is.)
        const k = /^(-?\d{1,9})L?$/.exec(y)?.[1], n = k ?? `CAST(${int(y)} AS INT)`, big = k ? `${k}L` : `CAST(${int(y)} AS BIGINT)`;
        if (u === 'DAY') return nodes[0]?.t === 'date' ? asDate(`DATE_ADD(CAST(${x} AS DATE), ${n})`) : `TIMESTAMP_MICROS(UNIX_MICROS(CAST(${x} AS TIMESTAMP)) + ${big} * 86400000000L)`;
        if (u === 'WEEK') return nodes[0]?.t === 'date' ? asDate(`DATE_ADD(CAST(${x} AS DATE), CAST(7 * ${int(y)} AS INT))`) : `TIMESTAMP_MICROS(UNIX_MICROS(CAST(${x} AS TIMESTAMP)) + ${big} * 604800000000L)`;
        if (u === 'MONTH') return asDate(`ADD_MONTHS(CAST(${x} AS DATE), ${n})`);
        if (u === 'QUARTER' || u === 'YEAR') return asDate(`ADD_MONTHS(CAST(${x} AS DATE), CAST(${u === 'YEAR' ? 12 : 3} * ${int(y)} AS INT))`);
        if (u === 'SECOND') return `TIMESTAMP_MICROS(UNIX_MICROS(CAST(${x} AS TIMESTAMP)) + CAST(ROUND(CAST(${y} AS DOUBLE) * 1000000.0e0, 0) AS BIGINT))`;
        const mult = u === 'HOUR' ? 3600000000 : 60000000;
        return `TIMESTAMP_MICROS(UNIX_MICROS(CAST(${x} AS TIMESTAMP)) + CAST(${int(y)} AS BIGINT) * ${mult})`;
      }
      case 'datediff': {
        const u = unit(z);
        if (u === 'DAY') return `CAST(DATEDIFF(CAST(${y} AS DATE), CAST(${x} AS DATE)) AS BIGINT)`;
        if (u === 'WEEK') return `((${daysSinceEpoch(y)} - (DAYOFWEEK(${y}) - 1)) - (${daysSinceEpoch(x)} - (DAYOFWEEK(${x}) - 1))) DIV 7`;
        if (u === 'MONTH') return `CAST((YEAR(${y}) - YEAR(${x})) * 12 + MONTH(${y}) - MONTH(${x}) AS BIGINT)`;
        if (u === 'QUARTER') return `CAST((YEAR(${y}) - YEAR(${x})) * 4 + QUARTER(${y}) - QUARTER(${x}) AS BIGINT)`;
        if (u === 'YEAR') return `CAST(YEAR(${y}) - YEAR(${x}) AS BIGINT)`;
        const n = u === 'HOUR' ? 3600 : u === 'MINUTE' ? 60 : 1;
        return `CAST((${epochSec(`DATE_TRUNC('${u.toLowerCase()}', CAST(${y} AS TIMESTAMP))`)} - ${epochSec(`DATE_TRUNC('${u.toLowerCase()}', CAST(${x} AS TIMESTAMP))`)}) / ${n}.0e0 AS BIGINT)`;
      }
      case 'start_of': return `CAST(CAST(DATE_TRUNC('${unit(y).toLowerCase()}', CAST(${x} AS TIMESTAMP)) AS DATE) AS TIMESTAMP)`;
      case 'end_of': {
        const u = unit(y);
        if (u === 'DAY') return `CAST(CAST(${x} AS DATE) AS TIMESTAMP)`;
        const m = u === 'YEAR' ? 12 : u === 'QUARTER' ? 3 : 1;
        return `CAST(DATE_SUB(ADD_MONTHS(CAST(DATE_TRUNC('${u.toLowerCase()}', CAST(${x} AS TIMESTAMP)) AS DATE), ${m}), 1) AS TIMESTAMP)`;
      }
      case 'today': return 'CAST(CURRENT_DATE() AS TIMESTAMP)';
      case 'now': case 'utcnow': return 'CAST(CURRENT_TIMESTAMP() AS TIMESTAMP)';
      case 'utctoday': return 'CAST(CAST(CURRENT_TIMESTAMP() AS DATE) AS TIMESTAMP)';
    }
    return super.fn(name, a);
  }

  agg(fn, x, extra = {}) {
    const cond = extra.filter;
    const masked = v => (cond ? `CASE WHEN ${cond} THEN ${v} END` : v);
    const condAnd = c => (cond ? `(${c}) AND (${cond})` : c);
    // An exact sum's value: a decimal already where it is another exact sum's (extra.decimal).
    const exact = () => masked(extra.decimal ? x : `CAST(${x} + 0.0e0 AS DECIMAL(38,15))`);
    switch (fn) {
      case 'sum': return extra.keep ? `SUM(${exact()})` : extra.exact && extra.t === 'double'
        ? `CAST(SUM(${exact()}) AS DOUBLE)` : extra.t === 'decimal' ? wrapCurrency(`SUM(${masked(x)})`) : `SUM(${masked(x)})`;
      case 'sum_currency': {
        const mx = `MAX(${masked(`ABS(${x})`)})`;
        return `CASE WHEN ${mx} >= 922337203685477.5808 THEN ${this.err(this.str(ERR_FIXED), 'decimal', `${mx} >= 922337203685477.5808`)} ELSE SUM(${masked(`ROUND(CAST(${x} AS DECIMAL(38,10)), 4)`)}) END`;
      }
      case 'avg': return extra.exact && extra.t === 'double'
        ? `CAST(AVG(${exact()}) AS DOUBLE)` : `AVG(${masked(x)})`;
      case 'min': return `MIN(${masked(x)})`;
      case 'max': return `MAX(${masked(x)})`;
      case 'count': return `NULLIF(COUNT(${masked(x)}), 0)`;
      case 'count0': return `COUNT(${masked(x)})`;
      case 'countrows': return `NULLIF(COUNT(${cond ? `CASE WHEN ${cond} THEN 1 END` : '*'}), 0)`;
      case 'dcount': return `(COUNT(DISTINCT ${masked(x)}) + COALESCE(MAX(CASE WHEN ${condAnd(`${x} IS NULL`)} THEN 1 ELSE 0 END), 0))`;
      case 'dcount0': return `COUNT(DISTINCT ${masked(x)})`;
      case 'dcountnb': return `NULLIF(COUNT(DISTINCT ${masked(x)}), 0)`;
      case 'countblank': return `NULLIF(COUNT(CASE WHEN ${condAnd(`${x} IS NULL`)} THEN 1 END), 0)`;
      case 'hasone': return `COALESCE(COUNT(DISTINCT ${masked(x)}) + COALESCE(MAX(CASE WHEN ${condAnd(`${x} IS NULL`)} THEN 1 ELSE 0 END), 0) = 1, FALSE)`;
      case 'product': {
        const cnt = `COUNT(${masked(x)})`, zc = `COUNT(CASE WHEN ${condAnd(`${x} = 0`)} THEN 1 END)`, nc = `COUNT(CASE WHEN ${condAnd(`${x} < 0`)} THEN 1 END)`;
        return `CASE WHEN ${cnt} = 0 THEN NULL WHEN ${zc} > 0 THEN 0.0e0
          ELSE CAST((1 - 2 * (${nc} % 2)) * EXP(SUM(${masked(`LN(ABS(CAST(${x} AS DOUBLE)))`)})) AS DOUBLE) END`;
      }
      case 'median': return `MEDIAN(${masked(x)})`;
      case 'stdev_s': return `STDDEV_SAMP(${masked(x)})`;
      case 'stdev_p': return `STDDEV_POP(${masked(x)})`;
      case 'var_s': return `VAR_SAMP(${masked(x)})`;
      case 'var_p': return `VAR_POP(${masked(x)})`;
      case 'concat': {
        const v = masked(`COALESCE(CAST(${x} AS STRING), '')`);
        const ord = extra.order?.length ? ` WITHIN GROUP (ORDER BY ${extra.order.join(', ')})` : '';
        return `STRING_AGG(${v}, ${extra.delim})${ord}`;
      }
      case 'pct_inc':
        if (/^[\d.]+$/.test(String(extra.k).trim())) return `PERCENTILE(${masked(fl(x))}, ${extra.k})`;
        // falls through when k is dynamic
      case 'pct_exc': case 'pctx_inc': case 'pctx_exc': {
        const inc = fn.endsWith('_inc'), i = 'CAST(FLOOR(dax_r) AS INT)', k = `COALESCE(${extra.k}, 0.0e0)`;
        const n = 'SIZE(dax_l)';
        const r = inc ? `${k} * (${n} - 1) + 1.0e0` : `${k} * (${n} + 1)`;
        const range = inc ? 'PERCENTILE.INC: k must lie in 0..1' : 'PERCENTILE.EXC: k must lie in 1/(n + 1)..n/(n + 1)';
        const lo = `COALESCE(TRY_ELEMENT_AT(dax_l, ${i}), 0.0e0)`;
        const hi = `COALESCE(TRY_ELEMENT_AT(dax_l, ${i} + 1), 0.0e0)`;
        const body = `CASE WHEN ${n} = 0 THEN NULL
          WHEN dax_r < 1.0e0 OR dax_r > ${n} THEN ${this.err(this.str(`DAX: ${range}`), 'double', `${n} <> 0 AND (dax_r < 1.0e0 OR dax_r > ${n})`)}
          WHEN dax_r = ${i} THEN TRY_ELEMENT_AT(dax_l, ${i})
          ELSE ${lo} + (dax_r - ${i}) * (${hi} - ${lo}) END`;
        const val = fn.startsWith('pctx_') ? masked(`COALESCE(${fl(x)}, 0.0e0)`) : masked(fl(x));
        const list = `SORT_ARRAY(COLLECT_LIST(${val}))`;
        return `(SELECT ${body} FROM (SELECT dax_l, ${r} AS dax_r FROM (SELECT ${list} AS dax_l) AS dax_a) AS dax_b)`;
      }
    }
    return super.agg(fn, x);
  }

  // LakeSail Sail 0.8.0 (DataFusion 51) has three optimizer/planner bugs on plain SQL:
  // 1. MergeProjection collapses cascading SELECT projections into exponential expression trees
  //    (e.g. ROUND/SAMPLE chains blow up from 90 ms to 28-48 s).
  // 2. PushDownFilter drops a constant-column WHERE predicate above UNION ALL of CROSS JOINs
  //    (COLUMNSTATISTICS).
  // 3. SortPreservingMergeExec fails schema checks over ProjectionExec + UnionExec (ORDER BY over UNION ALL).
  // Inserting Spark's standard /*+ COALESCE(1) */ hint on cascading pure-projection subqueries and
  // derived UNION ALL tables acts as an optimizer barrier without affecting leaf scans, JOINs, or GROUP BYs.
  finish(sql) {
    const edits = [];
    const stack = [];
    const n = sql.length;
    for (let i = 0; i < n; i++) {
      const ch = sql[i];
      if (ch === "'") {
        while (++i < n) { if (sql[i] === '\\') i++; else if (sql[i] === "'") break; }
        continue;
      }
      if (ch === '`') {
        while (++i < n && sql[i] !== '`') {}
        continue;
      }
      if (ch === '(') {
        const before = sql.slice(Math.max(0, i - 10), i);
        const after = sql.slice(i + 1, i + 45);
        const isFrom = /\bFROM\s*$/i.test(before);
        const isCte = /\b[vw]\d+\s+AS\s*$/i.test(before);
        const sel = (isFrom || isCte) && /^(SELECT\s+)(?!\/\*|DISTINCT\b|t\d+\.|1L\b|CAST\(NULL\b)/i.exec(after);
        const parent = stack.at(-1);
        if (parent && parent.selLen && !parent.seenFrom) parent.hasExpr = true;
        stack.push({ start: i, isFrom, isCte, selLen: sel ? sel[1].length : 0, hasUnion: false, hasBaseScan: false, hasNestedFrom: false, hasBarrier: false, seenFrom: false, hasExpr: false, hasChildExpr: false });
        continue;
      }
      if (ch === ')') {
        const f = stack.pop();
        if (!f) continue;
        const parent = stack.at(-1);
        if (parent && (f.hasExpr || f.hasChildExpr)) parent.hasChildExpr = true;
        if (f.isFrom && f.hasUnion && /^ AS \w+ (?:WHERE|ORDER BY)\b/i.test(sql.slice(i + 1, i + 30))) {
          edits.push({ pos: f.start + 1, text: 'SELECT /*+ COALESCE(1) */ * FROM (' });
          edits.push({ pos: i, text: ') AS _u' });
        } else if (f.selLen && !f.hasUnion && !f.hasBaseScan && !f.hasBarrier && f.hasNestedFrom && f.hasExpr && (f.hasChildExpr || f.isCte)) {
          edits.push({ pos: f.start + 1 + f.selLen, text: '/*+ COALESCE(1) */ ' });
        }
        continue;
      }
      const top = stack.at(-1);
      if (!top || (!top.isFrom && !top.selLen)) continue;
      if (ch === 'U' && sql.startsWith('UNION ALL', i)) top.hasUnion = true;
      else if (ch === 'F' && sql.startsWith('FROM ', i)) {
        top.seenFrom = true;
        const next = sql.slice(i + 5, i + 12);
        if (next[0] === '`') top.hasBaseScan = true;
        else if (next[0] === '(' || /^[vw]\d+\b/.test(next)) top.hasNestedFrom = true;
      } else if ((ch === 'G' && sql.startsWith('GROUP BY ', i)) || (ch === 'J' && sql.startsWith('JOIN ', i))) {
        top.hasBarrier = true;
      } else if (top.selLen && !top.seenFrom && ch === 'C' && sql.startsWith('CASE ', i)) {
        top.hasExpr = true;
      }
    }
    if (!edits.length) return sql;
    edits.sort((a, b) => b.pos - a.pos);
    let out = sql;
    for (const e of edits) out = out.slice(0, e.pos) + e.text + out.slice(e.pos);
    return out;
  }
}

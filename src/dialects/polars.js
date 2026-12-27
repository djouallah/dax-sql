// Polars SQL (pl.SQLContext, Polars main): arrow.js's SQL, as Polars reads it, over the
// query plan unnested, as T-SQL's.
// As arrow.js writes it, for Polars: WITH has no MATERIALIZED (a CTE is a lazy frame, computed
// once where it is read); each relation a SELECT reads a CTE of its own (the suite in 111.6 s so,
// 125.9 s nested); a blank-safe key is IS NOT DISTINCT FROM (as fast as = since
// pola-rs/polars#31049); a value is written where it is read, not bound in a subquery's row (Polars
// main since pola-rs/polars#31385 answers one, but slowly: 345 ms, not 1.6, for a division
// of 2M rows); a series whose bounds are a row's reads them by scalar subqueries. What it writes
// differently:
// - ROUND's places a constant; a sum in no order (SUM takes no ORDER BY).
// - A date is a TIMESTAMP at midnight, as a DAX date is a date and time (worker.py reads each
//   date column so): a Polars DATE takes no time of day (a fraction of a day added, FORMAT's
//   hours: "`nanosecond` operation not supported for dtype `date`").
// What each is for, on the Polars it runs on: conformance/engines/dax-sql-polars/repros.py.
import { ArrowDialect } from './arrow.js';
import { generalNumber } from './arrow-format.js';
import { formatNumber } from './polars-format.js';
import { polarsMath } from './polars-math.js';
import { LIFT_STATISTICAL, polarsStatisticalSQL, liftPolarsStatistical } from './polars-statistical.js';
import { textKey, textMinMax } from './text-key.js';
import { financialSQL, INLINE_FINANCIAL, DATED_FINANCIAL, POLARS_DATES, LIFT_FINANCIAL } from './duckdb-financial.js';

const FINANCIAL = new Set([...INLINE_FINANCIAL, ...DATED_FINANCIAL, 'XIRR']);

// A whole number (64 bits: Polars computes a CASE's branches no row takes too).
const int = v => `CAST(round(CAST(${v} AS NUMERIC)) AS BIGINT)`;
const UNITS = { day: 'DAY', week: 'WEEK', month: 'MONTH', quarter: 'QUARTER', year: 'YEAR', hour: 'HOUR', minute: 'MINUTE', second: 'SECOND' };
const unit = u => UNITS[String(u).replace(/'/g, '').toLowerCase()] ?? String(u).replace(/'/g, '').toUpperCase();
const part = (f, x) => `CAST(EXTRACT(${f} FROM ${x}) AS BIGINT)`;

const DATES = new Set(['start_of', 'end_of', 'today', 'utctoday']);

// A whole number the plan gives as a constant (a literal, or one negated): its value, else null.
const constInt = n => (n?.k === 'lit' && Number.isInteger(n.v) ? n.v
  : n?.k === 'pop' && n.op === 'neg' && n.a[0]?.k === 'lit' && Number.isInteger(n.a[0].v) ? -n.a[0].v : null);
// A date moved by a constant number of days, or of months: an INTERVAL (of months it is, of the
// month's last day at most).
const shifted = (x, k, of) => (k === 0 ? x : `(${x} ${k > 0 ? '+' : '-'} INTERVAL '${Math.abs(k)} ${of}')`);
const months = (x, k) => shifted(x, k, 'months');


export class PolarsDialect extends ArrowDialect {
  name = 'polars';
  nativeFns = new Set(['unicode', 'exact', 'format_number', 'dax_format_number']);
  // The financial functions of closed forms (duckdb-financial.js, inlined: no LATERAL), their dates
  // in Polars' arithmetic, their lists in its array_* lambdas. Those of many stages, or of a loop,
  // are lifted: a CTE for each stage, over every row at once (MDURATION's SQL 10 KB, 648 KB with its
  // stages inlined; a WITH RECURSIVE reads no outer row in a subquery, pola-rs/polars#31415).
  // (XNPV's cash flows as `amount|date` text, not JSON: Polars SQL parses none.)
  liftCalls = new Set(['dax_xirr', ...LIFT_STATISTICAL, ...LIFT_FINANCIAL]);
  liftCall(name, args, src, rid, alias, addCte, nodes = []) {
    if (LIFT_FINANCIAL.has(name)) return financialSQL(name, args, nodes, { inline: true, fns: FINANCIAL, dates: POLARS_DATES, lift: { src, rid, alias, addCte } });
    if (name !== 'dax_xirr') return liftPolarsStatistical(name, args, src, rid, alias, addCte);
    const [flows, rate, alt] = args;
    const f0 = alias('x'), f1 = alias('x'), f2 = alias('x'), fjb = alias('x'), f3 = alias('x'), bis = alias('x'), res = alias('x');
    const xf = v => `array_sum(array_transform(fl, lambda f: f.amount * pow(1.0e0 + ((${v}) - 1.0e0), -CAST(f.dt - first_dt AS DOUBLE) / 365.0e0)))`;
    const failure = alt === undefined ? "CAST('NaN' AS DOUBLE PRECISION)" : `CAST(${alt} AS DOUBLE PRECISION)`;
    addCte({ name: f0, sql: `SELECT ${rid}, CAST(${rate} AS DOUBLE PRECISION) AS rr, ${failure} AS fail, array_filter(array_transform(string_to_array(${flows}, ','), lambda f: {'amount': CAST(NULLIF(split_part(f, '|', 1), '') AS DOUBLE PRECISION), 'dt': CAST(CAST(NULLIF(split_part(f, '|', 2), '') AS DATE) AS BIGINT)}), lambda f: f.amount IS NOT NULL AND f.dt IS NOT NULL) AS fl FROM ${src}` });
    addCte({ name: f1, sql: `SELECT ${rid}, rr, fail, fl, array_lower(array_transform(fl, lambda f: f.dt)) AS first_dt, array_lower(array_transform(fl, lambda f: f.amount)) AS lo_amt, array_upper(array_transform(fl, lambda f: f.amount)) AS hi_amt FROM ${f0}` });
    addCte({ name: f2, sql: `SELECT ${rid}, rr, fail, fl, first_dt, 1.0e0 + rr AS v0, abs(array_sum(array_transform(array_filter(fl, lambda f: f.dt = first_dt), lambda f: f.amount))) AS s0, ${xf('1.0e0 + rr')} >= 0.0e0 AS up FROM ${f1} WHERE rr > -1.0e0 AND lo_amt < 0.0e0 AND hi_amt > 0.0e0` });
    addCte({ name: fjb, sql: `SELECT ${rid}, MIN(CASE WHEN up AND ${xf('v0 * pow(2.0e0, j)')} < 0.0e0 THEN j WHEN NOT up AND ${xf('v0 / pow(2.0e0, j)')} >= 0.0e0 THEN j END) AS jb FROM ${f2} CROSS JOIN (SELECT * FROM generate_series(CAST(1 AS BIGINT), CAST(63 AS BIGINT)) AS r(j)) AS js GROUP BY ${rid}` });
    addCte({ name: f3, sql: `SELECT a.*, b.jb FROM ${f2} AS a LEFT JOIN ${fjb} AS b ON a.${rid} = b.${rid}` });
    const aExpr = 'CASE WHEN up THEN v0 * pow(2.0e0, jb - 1) ELSE v0 / pow(2.0e0, jb) END';
    const bExpr = 'CASE WHEN up THEN v0 * pow(2.0e0, jb) ELSE v0 / pow(2.0e0, jb - 1) END';
    const mid = '((lo + hi) / 2.0e0)', fm = xf(mid);
    addCte({ name: `${bis}(i, ${rid}, lo, hi, flo, up, s0, first_dt, fl)`, sql: `SELECT CAST(0 AS BIGINT), ${rid}, ${aExpr}, ${bExpr}, ${xf(aExpr)}, up, s0, first_dt, fl FROM ${f3} WHERE jb IS NOT NULL UNION ALL SELECT i + 1, ${rid}, CASE WHEN ${fm} >= 0.0e0 THEN ${mid} ELSE lo END, CASE WHEN ${fm} >= 0.0e0 THEN hi ELSE ${mid} END, CASE WHEN ${fm} >= 0.0e0 THEN ${fm} ELSE flo END, up, s0, first_dt, fl FROM ${bis} WHERE i < 200 AND NOT (i > 0 AND hi - lo < 1e-8 * greatest(1.0e0, lo) AND abs(flo) < 1e-8 * s0)` });
    addCte({ name: res, sql: `SELECT s.${rid}, COALESCE(CASE WHEN r.up THEN r.hi ELSE r.lo END - 1.0e0, s.fail) AS val FROM ${f0} AS s LEFT JOIN (SELECT ${rid}, lo, hi, up FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY ${rid} ORDER BY i DESC) AS rn FROM ${bis}) AS q WHERE rn = 1) AS r ON s.${rid} = r.${rid}` });
    return { cte: res, col: 'val', recursive: true };
  }
  // An inner join's condition that holds a subquery in a WHERE: Polars refuses it in ON
  // ("subqueries are not currently supported in the JOIN ... ON clause": pola-rs/polars#31413).
  subqueryInOn = false;
  // Text as Power BI compares it equal (whatever the case of an ASCII letter, but é is no É): a key
  // equal for two texts exactly then, Polars having no TRANSLATE: the text upper, and its letters
  // past ASCII as they are (UPPER raises those too). A constant's computed here.
  // Text a query makes grouped as Power BI compares it (plan-sql: DISTINCT and GROUP BY), and a
  // group's first spelling (Polars keeps the rows' order).
  foldText(sql) { return this.asciiUpper(sql); }
  firstOf(sql) { return `FIRST(${sql})`; }
  // Text in Power BI's order (text-key.js): ORDER BY, MIN and MAX, < and >.
  textSortKey(sql) { return textKey(sql); }
  textMinMax(fn, x, key, e) { return textMinMax((f, v, o) => this.agg(f, v, o), fn, x, key, e); }
  // Polars' rolling_sum does not support decimal[38,s] on bounded ROWS BETWEEN frames. Use exact
  // LAG/LEAD for single-row offsets and small windows (preserving decimal precision), and cast
  // larger/unbounded-offset decimal frames to DOUBLE.
  windowSum(argSql, argType, overSpec, frame, rowBoundSql) {
    const { start, end } = frame;
    const shift = k => (k === 0 ? argSql : k < 0 ? `LAG(${argSql}, ${-k}) OVER (${overSpec})` : `LEAD(${argSql}, ${k}) OVER (${overSpec})`);
    if (start != null && end != null) {
      if (start === end) return shift(start);
      if (end - start <= 12) {
        const terms = Array.from({ length: end - start + 1 }, (_, i) => shift(start + i));
        return `CASE WHEN (${terms.map(t => `(${t} IS NOT NULL)`).join(' OR ')}) THEN (${terms.map(t => `COALESCE(${t}, 0)`).join(' + ')}) END`;
      }
      if (argType === 'decimal') {
        const f = `ROWS BETWEEN ${rowBoundSql(start, true)} AND ${rowBoundSql(end, false)}`;
        return `SUM(CAST(${argSql} AS DOUBLE)) OVER (${[overSpec, f].filter(Boolean).join(' ')})`;
      }
    } else if (argType === 'decimal' && !(start == null && end === 0)) {
      const f = `ROWS BETWEEN ${rowBoundSql(start, true)} AND ${rowBoundSql(end, false)}`;
      return `SUM(CAST(${argSql} AS DOUBLE)) OVER (${[overSpec, f].filter(Boolean).join(' ')})`;
    }
    return null;
  }
  standard(name, a, nodes, t, scalar) {
    if (name === 'add_microseconds') {
      // fromSerial emits cast(round(days * 86400000000, 0), 'int'): keep microsecond rounding in
      // f64 instead of Polars' CAST AS NUMERIC (Decimal(38,9)), which overflows f64's 53-bit
      // mantissa past 9e6 and turns 3918413099999999.5 (2024-03-01 00:05:00) into .486328832 -> 00:04:59.
      const r = nodes?.[1]?.k === 'pop' && nodes[1].op === 'cast' && nodes[1].a[0]?.k === 'pop' && nodes[1].a[0].op === 'call' && nodes[1].a[0].name === 'round' && nodes[1].a[0].a[1]?.k === 'lit' && nodes[1].a[0].a[1].v === 0
        ? nodes[1].a[0].a[0] : null;
      if (r) {
        const v = `CAST(${scalar(r)} AS DOUBLE PRECISION)`;
        return `(CAST(${a[0]} AS TIMESTAMP) + TRY_CAST(SIGN(${v}) * FLOOR(ABS(${v}) + 0.49999999999999994) AS BIGINT) * INTERVAL '1 microsecond')`;
      }
      return `(CAST(${a[0]} AS TIMESTAMP) + CAST(${a[1]} AS BIGINT) * INTERVAL '1 microsecond')`;
    }
    return super.standard(name, a, nodes, t, scalar);
  }
  asciiUpper(sql, v) {
    if (typeof v === 'string') return this.str(`${v.toUpperCase()}\u0001${v.replace(/[A-Za-z]/g, '')}`);
    return `(UPPER(${sql}) || CHR(1) || REGEXP_REPLACE(${sql}, '[A-Za-z]', '', 'g'))`;
  }
  // Exact ASCII case-insensitive equality against pure-ASCII constants without REGEXP_REPLACE:
  // non-ASCII strings have OCTET_LENGTH > LENGTH and can never equal a pure-ASCII constant.
  asciiEq(op, col, lits) {
    const test = op === 'in'
      ? `(OCTET_LENGTH(${col}) = LENGTH(${col}) AND UPPER(${col}) IN (${lits.map(v => this.str(v.toUpperCase())).join(', ')}))`
      : `(OCTET_LENGTH(${col}) = LENGTH(${col}) AND UPPER(${col}) = ${this.str(lits[0].toUpperCase())})`;
    return op === 'ne' ? `(NOT ${test})` : test;
  }

  // No var_pop or stddev_pop: the sample's, times (n - 1) / n (0 for one value).
  agg(fn, x, extra = {}) {
    if (fn !== 'var_p' && fn !== 'stdev_p') return super.agg(fn, x, extra);
    const f = extra.filter ? ` FILTER (WHERE ${extra.filter})` : '', n = `COUNT(${x})${f}`;
    const v = `CASE WHEN ${n} = 1 THEN 0e0 ELSE var_samp(${x})${f} * (${n} - 1) / ${n} END`;
    return fn === 'var_p' ? v : `sqrt(${v})`;
  }

  // Polars main supports error(msg) natively (pola-rs/polars#31182); guard with `when` when inside
  // an aggregate or CASE branch that Polars evaluates eagerly.
  err(msg, t = 'double', when) {
    const e = when ? `CASE WHEN ${when} THEN error(${msg}) END` : `error(${msg})`;
    const ty = this.type(t);
    return ty ? `CAST(${e} AS ${ty})` : e;
  }

  // A date: a TIMESTAMP (a cast to one at midnight), a constant one too.
  type(t) { return t === 'date' ? 'TIMESTAMP' : super.type(t); }
  // A number to a fixed decimal as Power BI: ten-thousandths as a double, rounded half away from
  // zero (CURRENCY(1.00005) is 1.0001; Polars' CAST cuts it, its round goes half to even).
  cast(sql, t, from) {
    // Text (or variant stored as text) to a date or a number: TRY_CAST, Polars computing a CASE's
    // branches no row takes too (VALUE("abc") or variant 'Sales Amount' fails a plain CAST).
    if ((from === 'string' || from === 'variant') && (t === 'datetime' || t === 'date' || t === 'int' || t === 'double' || t === 'decimal')) {
      const ty = t === 'date' || t === 'datetime' ? 'TIMESTAMP' : this.type(t);
      return `TRY_CAST(${sql} AS ${ty})`;
    }
    if (t === 'date') return `CAST(CAST(${sql} AS DATE) AS TIMESTAMP)`;
    // A number to a whole number rounded half away from zero, as DAX (Polars' CAST cuts: EOMONTH by -1.5 months is -2).
    // TRY_CAST avoids failing on ±Infinity/NaN in an untaken CASE branch Polars evaluates eagerly.
    if (t === 'int' && (from === 'double' || from === 'decimal')) return `TRY_CAST(SIGN(${sql}) * FLOOR(ABS(${sql}) + 0.5) AS BIGINT)`;
    if (t === 'decimal' && (from === 'double' || from === 'decimal')) {
      const m = `(CAST(${sql} AS DOUBLE PRECISION) * 10000)`;
      return `CAST(SIGN(${m}) * FLOOR(ABS(${m}) + 0.5) / 10000 AS DECIMAL(19,4))`;
    }
    return super.cast(sql, t);
  }
  // A double negated as times -1: Polars' -x of 0.0 is 0.0, not -0.0 (pola-rs/polars#31412,
  // declined: signed zero is outside Polars' data model, so this stays; Power BI: -0.0 & "" is
  // "-0", 1 / -0.0 is -Infinity).
  neg(sql, t) { return t === 'double' ? `(${sql} * -1)` : `(-${sql})`; }
  literal(v, t) { return Object.is(v, -0) && t === 'double' ? '(CAST(0 AS DOUBLE PRECISION) * -1)' : super.literal(v, t); }
  datetime(v) { return /\d:\d/.test(v) ? `TIMESTAMP ${this.str(v)}` : `TIMESTAMP ${this.str(`${v} 00:00:00`)}`; }
  blankOf(t) { return t === 'datetime' || t === 'date' ? "TIMESTAMP '1899-12-30 00:00:00'" : super.blankOf(t); }
  // generate_series as a table (its scalar form is a list); dates by a step of n days
  // (pola-rs/polars#31054).
  series(start, end, step, t) {
    if (t === 'datetime') return `(SELECT v FROM generate_series(CAST(CAST(${start} AS DATE) AS TIMESTAMP), CAST(CAST(${end} AS DATE) AS TIMESTAMP), ${int(step)} * INTERVAL '1 day') AS r(v))`;
    if (t === 'int') return `(SELECT * FROM generate_series(CAST(${start} AS BIGINT), CAST(${end} AS BIGINT), CAST(${step} AS BIGINT)) AS r(v))`;
    return super.series(start, end, step, t);
  }

  // A number as text, General Number's digits (tpcds fuzz3-0136, CONCATENATEX of prices).
  text(sql, t) { return t === 'double' || t === 'decimal' ? generalNumber(sql, t, true) : super.text(sql, t); }

  // A quotient is a double, as DAX's is: Polars keeps a decimal's scale in a division by one (a
  // DECIMAL(38,10), by design: pola-rs/polars#29520), so that at scale the digits past it are
  // lost (tpcds fuzz3-0126 at SF1: 111.77739, DuckDB 111.777384). TRY_CAST avoids failing on
  // untaken string branches of variant CASEs (blind20261206x47654918857-0011).
  // Over one value (a constant, a total cross-joined) Polars multiplies a column by its reciprocal,
  // whose last bit may be off (1889509.4000000001 for 18895094000 / 10000; by design:
  // pola-rs/polars#23741, #30136), so that equal quotients do not tie. The divisor times a 1 that
  // is a column's, the dividend's own: divided row by row, exactly.
  div(a, b, cols = () => []) {
    const of = cols(), d = `TRY_CAST(${b} AS DOUBLE PRECISION)`;
    return `(TRY_CAST(${a} AS DOUBLE PRECISION) / ${of.length ? `(${d} * (1 + CAST((${of.map(c => `${c} IS NULL`).join(' OR ')}) AS DOUBLE PRECISION) * 0))` : d})`;
  }
  // A decimal in arithmetic whose result is a double (a fixed decimal times a double): a double, as
  // DAX computes it. Polars keeps it a decimal, exactly (85.719 * 0.25 is 21.42975, where a double's
  // 21.429749999999998 rounds to 21.4297 as a fixed decimal, as Power BI has it).
  operand(sql, from, to) { return from === 'decimal' && to === 'double' ? `CAST(${sql} AS DOUBLE PRECISION)` : sql; }
  // A quotient that is a fixed decimal (a double's whole ten-thousandths over 10000): a decimal, as
  // DAX holds one, so that sums of them are exact and equal ones tie (Polars' division is a
  // double's: RANKX of costs that tie in Power BI, edges fuzz3-0118).
  result(sql, op, t) { return op === 'div' && t === 'decimal' ? `CAST(${sql} AS DECIMAL(19,4))` : sql; }

  // NETWORKDAYS(start, end[, weekend[, holidays]]), as duckdb-math.js counts: whole weeks, then the
  // days left (7 at most) one by one; the holidays counted by the plan (holiday_workday: whether
  // one is a workday between them). A day is its number since 1970 (Thursday), its ISO weekday
  // from that.
  networkdays(name, [x, y, z, h]) {
    const day = v => `CAST(CAST(COALESCE(${v}, ${this.blankOf('date')}) AS DATE) AS BIGINT)`;
    const w = z ? int(z) : '1';
    const iso = n => `((((${n}) % 7) + 10) % 7 + 1)`;
    const bad = `NOT (${w} BETWEEN 1 AND 7 OR ${w} BETWEEN 11 AND 17)`;
    const work = n => `CASE WHEN ${w} BETWEEN 1 AND 7 THEN CASE WHEN (${iso(n)} + 8 - ${w}) % 7 NOT IN (0, 6) THEN 1 ELSE 0 END
      WHEN ${w} BETWEEN 11 AND 17 THEN CASE WHEN ${iso(n)} % 7 <> ${w} - 11 THEN 1 ELSE 0 END ELSE ${this.err("'DAX: invalid weekend code'", 'int', bad)} END`;
    const s = day(x), e = day(y), lo = `LEAST(${s}, ${e})`;
    if (name === 'dax_holiday_workday') return `(${day(h)} BETWEEN ${lo} AND GREATEST(${s}, ${e}) AND ${work(day(h))} = 1)`;
    const days = `(ABS(${e} - ${s}) + 1)`;
    const week = `CASE WHEN ${w} BETWEEN 1 AND 7 THEN 5 WHEN ${w} BETWEEN 11 AND 17 THEN 6 ELSE ${this.err("'DAX: invalid weekend code'", 'int', bad)} END`;
    const rem = Array.from({ length: 7 }, (_, i) => `CASE WHEN ${i} < ${days} % 7 THEN ${work(`${lo} + ${i}`)} ELSE 0 END`).join(' + ');
    return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE CAST(CASE WHEN ${s} > ${e} THEN -1 ELSE 1 END * (DIV(${days}, 7) * (${week}) + ${rem} - COALESCE(${h ?? '0'}, 0)) AS BIGINT) END`;
  }

  gcdLcm(name, x, y) {
    const m = `LEAST(CAST(${x} AS BIGINT), CAST(${y} AS BIGINT))`;
    const n = `GREATEST(CAST(${x} AS BIGINT), CAST(${y} AS BIGINT))`;
    const r = `range(CAST(1 AS BIGINT), CAST(FLOOR(SQRT(CAST(GREATEST(${m}, 1) AS DOUBLE PRECISION))) AS BIGINT) + 1)`;
    const big = `array_get(array_filter(array_transform(${r}, lambda dax_d: CASE WHEN (${m}) > 0 AND (${m}) % dax_d = 0 AND (${n}) % GREATEST(DIV(${m}, dax_d), 1) = 0 THEN DIV(${m}, dax_d) ELSE CAST(0 AS BIGINT) END), lambda dax_x: dax_x > 0), 1)`;
    const small = `array_get(array_reverse(array_filter(array_transform(${r}, lambda dax_d: CASE WHEN (${m}) > 0 AND (${m}) % dax_d = 0 AND (${n}) % dax_d = 0 THEN dax_d ELSE CAST(0 AS BIGINT) END), lambda dax_x: dax_x > 0)), 1)`;
    const g = `CASE WHEN (${m}) <= 0 THEN GREATEST(${n}, CAST(0 AS BIGINT)) ELSE COALESCE(${big}, ${small}, CAST(1 AS BIGINT)) END`;
    return name === 'dax_gcd' ? g : `CASE WHEN (${m}) <= 0 THEN CAST(0 AS BIGINT) ELSE DIV(${n}, GREATEST(${g}, 1)) * (${m}) END`;
  }

  fn(name, a, nodes = []) {
    if (name === 'format_number' || name === 'dax_format_number') return formatNumber(a[0], JSON.parse(nodes[1].v), nodes[0].t, nodes[2]?.v);
    if (name === 'dax_gcd' || name === 'dax_lcm') return this.gcdLcm(name, a[0], a[1]);
    if (name === 'dax_hash') {
      const s = `CONCAT(${a.map((v, i) => {
        const t = nodes[i]?.t ?? 'variant';
        const val = t === 'string' ? `TRIM(TRAILING ' ' FROM LOWER(${v}))` : `CAST(${v} AS TEXT)`;
        return `${this.str(t)}, CASE WHEN ${v} IS NULL THEN 'n' ELSE 'v' || ${val} END`;
      }).join(", CHR(31), ")})`;
      return `CAST(array_sum(array_transform(range(CAST(1 AS BIGINT), CAST(LENGTH(${s}) AS BIGINT) + 1), lambda dax_i: CAST(ASCII(SUBSTR(${s}, dax_i, 1)) AS BIGINT) * ((dax_i * 1000003 + 17) % 1000000007) + dax_i * 31)) AS BIGINT)`;
    }
    if (name.startsWith('dax_')) { const m = polarsMath(name, a) ?? polarsStatisticalSQL(name, a) ?? financialSQL(name, a, nodes, { inline: true, fns: FINANCIAL, dates: POLARS_DATES }); if (m != null) return m; }
    if (name === 'dax_rand') return 'random()';
    // (Its bounds whole numbers already: the plan's CEILING and FLOOR.)
    if (name === 'dax_randbetween') return `CAST(floor(random() * (${a[1]} - ${a[0]} + 1)) + ${a[0]} AS BIGINT)`;
    if (name === 'dax_networkdays' || name === 'dax_holiday_workday') return this.networkdays(name, a);
    if (name === 'divide') return super.fn(name, [a[0], `CAST(${a[1]} AS DOUBLE PRECISION)`, ...a.slice(2)], nodes);
    // TRIM of spaces alone (Polars' TRIM takes a tab, U+3000 too), runs of them inside one; LEN in
    // UTF-16 units, as DAX counts (a character past U+FFFF is two).
    if (name === 'trim_ends') return `TRIM(BOTH ' ' FROM ${a[0]})`;
    if (name === 'len') return `(length(${a[0]}) + length(regexp_replace(${a[0]}, '[^\\x{10000}-\\x{10FFFF}]', '', 'g')))`;
    // The time in UTC as a TIMESTAMP: Polars' timezone('UTC', now()) keeps the zone (now() a
    // naive timestamp: pola-rs/polars#31355), which no TIMESTAMP compares with.
    if (name === 'utcnow') return "CAST(timezone('UTC', now()) AS TIMESTAMP)";
    if (name === 'utctoday') return "CAST(CAST(timezone('UTC', now()) AS DATE) AS TIMESTAMP)";
    // The functions of a date that give a DATE: a TIMESTAMP.
    if (DATES.has(name)) return `CAST(${super.fn(name, a, nodes)} AS TIMESTAMP)`;
    const [x, y, z] = a;
    switch (name) {
      case 'round': {
        const n = nodes[1];
        // A double to a whole number: its binary value rounded half away from zero, as DuckDB's
        // round does (a fixed decimal's ten-thousandths: 403038.49999999994 is 403038). Polars'
        // cast of a double to a decimal keeps no such digits (403038.5), and its round of a double
        // is half to even. The largest double below a half added: x + 0.5 would round
        // 0.49999999999999994 up, and an odd whole number past 2^52 too. The value is named twice
        // only, and only in a fixed decimal's own rounding (its value times 10000: standard.js's
        // currency): Polars names no value once, so a value is written where it is read, and a
        // ROUND's 15 digits write their value inside several times already (tpcds fuzz-0069: its
        // SQL 1.9 MB, 6.7 MB were every whole-number round this one).
        const exactWhole = x0 => x0?.k === 'pop' && x0.op === 'mul' && x0.a[1]?.k === 'lit' && (x0.a[1].v === 10000 || x0.a[1].v === 86400000000);
        if (n?.k === 'lit' && n.v === 0 && nodes[0]?.t === 'double' && exactWhole(nodes[0])) {
          const v = `CAST(${x} AS DOUBLE PRECISION)`;
          return `(sign(${v}) * floor(abs(${v}) + 0.49999999999999994))`;
        }
        // A value Polars' decimal holds (1e29 at most, a NaN or an infinity none), else a blank: Polars
        // computes a CASE's branches no row takes too, a 15-digit reading of 0 among them (log10(0):
        // REPT("ab", 0) failed), and a whole number of that blank too (FORMAT of a measure: an
        // infinity made 1e28 failed its cast to BIGINT). The value is written once (bounded, the
        // bounds a blank); one past 1e28 is a blank, where its cast failed before.
        const num = `CAST(NULLIF(NULLIF(LEAST(GREATEST(${x}, -1e28), 1e28), 1e28), -1e28) AS NUMERIC)`;
        if (n?.k === 'lit' && Number.isInteger(n.v)) return `CAST(round(${num}, ${n.v}) AS DOUBLE PRECISION)`;
        return `CAST(round(${num} * power(10, ${y})) / power(10, ${y}) AS DOUBLE PRECISION)`;
      }
      // A date less a date is a duration (its BIGINT microseconds): days as the days since 1970.
      case 'datediff': {
        const u = unit(z), days = v => `CAST(CAST(${v} AS DATE) AS BIGINT)`, dow = v => part('DOW', v);
        if (u === 'DAY') return `(${days(y)} - ${days(x)})`;
        if (u === 'WEEK') return `CAST(((${days(y)} - ${dow(y)}) - (${days(x)} - ${dow(x)})) / 7 AS BIGINT)`;
        return super.fn(name, a, nodes);
      }
      case 'eomonth': {
        const k = constInt(nodes[1]);
        if (k != null) return `CAST(last_day(${months(x, k)}) AS TIMESTAMP)`;
        return `CAST(last_day(${x} + ${int(y)} * INTERVAL '1 month') AS TIMESTAMP)`;
      }
      case 'add_interval': {
        const u = unit(z), k = constInt(nodes[1]);
        if (u === 'DAY') return k != null ? shifted(x, k, 'days') : `(${x} + ${int(y)} * INTERVAL '1 day')`;
        if (u === 'WEEK') return `(${x} + 7 * ${int(y)} * INTERVAL '1 day')`;
        const per = u === 'YEAR' ? 12 : u === 'QUARTER' ? 3 : 1;
        if ((u === 'MONTH' || u === 'QUARTER' || u === 'YEAR') && k != null) return months(x, per * k);
        if (u === 'MONTH' || u === 'QUARTER' || u === 'YEAR') return `(${x} + ${per} * ${int(y)} * INTERVAL '1 month')`;
        if (u === 'SECOND') return `(${x} + CAST(round(CAST(${y} AS NUMERIC) * 1000000) AS BIGINT) * INTERVAL '1 microsecond')`;
        return `(${x} + ${int(y)} * INTERVAL '1 ${u.toLowerCase()}')`;
      }
    }
    return super.fn(name, a, nodes);
  }
}

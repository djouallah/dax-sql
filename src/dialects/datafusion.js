// Apache DataFusion's SQL (tested on main): arrow.js's SQL, as DataFusion reads it, over the
// query plan unnested (planSql { unnest: true }). DataFusion 56 unnests some correlated
// subqueries itself (EXISTS and IN, a scalar subquery, LATERAL), but not robustly: the correlated
// plan's suite run (2026-12-04) was stopped past 40 min. As arrow.js writes it, for DataFusion: each relation a SELECT reads a CTE of
// its own (DataFusion's parser nests only so deep); a blank-safe key IS NOT DISTINCT FROM, which
// DataFusion joins on as on =; a value written where it is read (not bound in a subquery's row: a
// correlated subquery). What it writes differently:
// - An interval of n units is cast from text ('n days'): no make_interval.
// - generate_series is a table (its rows' column `value`); a series whose bounds are a row's
//   reads them by scalar subqueries (its table function takes constant arguments only).
// - A sum of floating-point values as a DECIMAL's (the same at each read of its CTE); MEDIAN is median.
import { ArrowDialect, KEEP_UPPER } from './arrow.js';
import { POLARS_MATH, polarsMath } from './polars-math.js';
import { POLARS_STATISTICAL, LIFT_STATISTICAL, polarsStatisticalSQL, liftPolarsStatistical } from './polars-statistical.js';
import { textKey, textMinMax } from './text-key.js';
import { financialSQL, INLINE_FINANCIAL, DATED_SIMPLE_FINANCIAL, DATAFUSION_DATES } from './duckdb-financial.js';
import { datafusionFinancialSQL, DATAFUSION_EXTRA_FINANCIAL, LIFT_DF_FINANCIAL, liftDatafusionFinancial } from './datafusion-financial.js';
import { formatNumber, formatDate, dfGeneralNumber } from './datafusion-format.js';

const FINANCIAL = new Set([...INLINE_FINANCIAL, ...DATED_SIMPLE_FINANCIAL, ...DATAFUSION_EXTRA_FINANCIAL, 'XNPV', 'XIRR']);

const UNITS = { day: 'DAY', week: 'WEEK', month: 'MONTH', quarter: 'QUARTER', year: 'YEAR', hour: 'HOUR', minute: 'MINUTE', second: 'SECOND' };
const unit = u => UNITS[String(u).replace(/'/g, '').toLowerCase()] ?? String(u).replace(/'/g, '').toUpperCase();
const part = (f, x) => `CAST(date_part('${f.toLowerCase()}', ${x === 'NULL' ? 'CAST(NULL AS TIMESTAMP)' : x}) AS BIGINT)`;
// A whole number, rounded half away from zero.
const int = v => `CAST(round(CAST(${v} AS DOUBLE)) AS BIGINT)`;
// n units as an interval.
const every = (n, u) => `CAST(CONCAT(CAST(${n} AS VARCHAR), ' ${u}') AS INTERVAL)`;
const days = v => `CAST(CAST(${v} AS DATE) AS BIGINT)`;
// A series of bounds that are not constants: this many steps at most.
export const SERIES_STEPS = 1000000;

export class DataFusionDialect extends ArrowDialect {
  name = 'datafusion';
  // DataFusion main supports spill-safe WITH x AS MATERIALIZED (...) (MaterializedCteExec);
  // materialize multi-read CTEs with joins/aggregates so fact scans execute once instead of inline.
  materialized = 'MATERIALIZED ';
  materializeCte(d, { totalReads, cteReads, heavy }) {
    return !d.recursive && (cteReads >= 2 || (totalReads >= 2 && heavy) || totalReads >= 3);
  }
  // Native FORMAT, general_number, parse_number, and parse_datetime avoid passes/text.js's cascading projection chains.
  nativeFns = new Set(['unicode', 'exact', 'format_number', 'format_date', 'dax_format_number', 'dax_format_date', 'general_number', 'parse_number', 'parse_datetime']);
  // DAX's functions the plan writes from its common operators (functions/statistical.js).
  // DAX's math functions as Polars writes them (polars-math.js), in DataFusion's operators.
  daxFns = new Set(['GEOMEAN', 'GEOMEANX', 'RANK.EQ', 'FIRSTNONBLANKVALUE', 'LASTNONBLANKVALUE', 'LINEST', 'LINESTX', 'FORMAT LOCALE', 'FORMAT 37 DECIMALS', 'GCD', 'LCM', 'HASH', 'NETWORKDAYS', 'RAND', 'RANDBETWEEN', ...POLARS_MATH, ...POLARS_STATISTICAL]);
  // The financial functions of closed forms (duckdb-financial.js, inlined).
  financialFns = FINANCIAL;
  liftCalls = new Set(['dax_xnpv', 'dax_xirr', ...LIFT_STATISTICAL, ...LIFT_DF_FINANCIAL]);
  liftCall(name, args, src, rid, alias, addCte, nodes) {
    if (LIFT_DF_FINANCIAL.includes(name)) return liftDatafusionFinancial(name, args, nodes, src, rid, alias, addCte);
    if (name !== 'dax_xnpv' && name !== 'dax_xirr') return liftPolarsStatistical(name, args, src, rid, alias, addCte, { df: true });
    const [flows, rate, alt] = args;
    const f0 = alias('x'), f1 = alias('x'), res = alias('x');
    if (name === 'dax_xnpv') {
      addCte({ name: f0, sql: `SELECT ${rid}, rr, TRY_CAST(NULLIF(split_part(f, '|', 1), '') AS DOUBLE) AS amount, TRY_CAST(NULLIF(split_part(f, '|', 2), '') AS DATE) AS dt FROM (SELECT ${rid}, CAST(${rate} AS DOUBLE) AS rr, UNNEST(string_to_array(${flows}, ',')) AS f FROM ${src}) AS u` });
      addCte({ name: f1, sql: `SELECT *, MIN(dt) OVER (PARTITION BY ${rid}) AS first_dt FROM ${f0} WHERE amount IS NOT NULL AND dt IS NOT NULL` });
      addCte({ name: res, sql: `SELECT ${rid}, CASE WHEN MAX(rr) > -1.0 THEN SUM(amount / pow(1.0 + rr, CAST(CAST(dt AS BIGINT) - CAST(first_dt AS BIGINT) AS DOUBLE) / 365.0)) ELSE 'NaN'::DOUBLE END AS val FROM ${f1} GROUP BY ${rid}` });
      return { cte: res, col: 'val', recursive: false };
    }
    // XIRR: match Power BI's exact bisection stopping rule (hi - lo < 1e-8 * max(1, lo) AND
    // |f(lo)| < 1e-8 * s0, returning (up ? hi : lo) - 1) in 4 CTEs: 3 coarse dyadic steps
    // (256 x 256 x 16 = 20 bits) + 1 10-bit subgrid (1024-way, bits 21..30) finding the exact
    // stopping bit s.
    const s0 = alias('x'), fl = alias('x'), fjb = alias('x'), b0 = alias('x'), b1 = alias('x'), b2 = alias('x'), b3 = alias('x'), b4g = alias('x'), b4k = alias('x'), b4 = alias('x');
    const fail = alt === undefined ? "'NaN'::DOUBLE" : `CAST(${alt} AS DOUBLE)`;
    addCte({ name: s0, sql: `SELECT ${rid}, CAST(${rate} AS DOUBLE) AS rr, ${fail} AS fail, ${flows} AS flows FROM ${src}` });
    addCte({ name: f0, sql: `SELECT ${rid}, rr, TRY_CAST(NULLIF(split_part(f, '|', 1), '') AS DOUBLE) AS amount, TRY_CAST(NULLIF(split_part(f, '|', 2), '') AS DATE) AS dt FROM (SELECT ${rid}, rr, UNNEST(string_to_array(flows, ',')) AS f FROM ${s0} WHERE flows IS NOT NULL) AS u` });
    addCte({ name: fl, sql: `SELECT ${rid}, rr, amount, CAST(CAST(dt AS BIGINT) - CAST(MIN(dt) OVER (PARTITION BY ${rid}) AS BIGINT) AS DOUBLE) / 365.0 AS yrs, dt = MIN(dt) OVER (PARTITION BY ${rid}) AS is_first FROM ${f0} WHERE amount IS NOT NULL AND dt IS NOT NULL` });
    addCte({ name: f1, sql: `SELECT ${rid}, 1.0 + MAX(rr) AS v0, abs(SUM(CASE WHEN is_first THEN amount ELSE 0.0 END)) AS s0, SUM(amount * pow(1.0 + rr, -yrs)) >= 0.0 AS up FROM ${fl} GROUP BY ${rid} HAVING MAX(rr) > -1.0 AND MIN(amount) < 0.0 AND MAX(amount) > 0.0` });
    addCte({ name: fjb, sql: `SELECT ${rid}, MIN(j) AS jb FROM (SELECT a.${rid}, gs.j, a.up, SUM(b.amount * pow(CASE WHEN a.up THEN a.v0 * pow(2.0, gs.j) ELSE a.v0 / pow(2.0, gs.j) END, -b.yrs)) AS fv FROM ${f1} AS a JOIN ${fl} AS b ON a.${rid} = b.${rid} CROSS JOIN generate_series(1, 63) AS gs(j) GROUP BY a.${rid}, gs.j, a.up) AS s WHERE (up AND fv < 0.0) OR (NOT up AND fv >= 0.0) GROUP BY ${rid}` });
    addCte({ name: b0, sql: `SELECT a.${rid}, a.up, a.s0, CASE WHEN a.up THEN a.v0 * pow(2.0, b.jb - 1) ELSE a.v0 / pow(2.0, b.jb) END AS lo, CASE WHEN a.up THEN a.v0 * pow(2.0, b.jb) ELSE a.v0 / pow(2.0, b.jb - 1) END AS hi FROM ${f1} AS a JOIN ${fjb} AS b ON a.${rid} = b.${rid}` });
    const step = (prev, next, w) => addCte({ name: next, sql: `SELECT ${rid}, MAX(up) AS up, MAX(s0) AS s0, MAX(lo) + COALESCE(MAX(CASE WHEN fv >= 0.0 THEN k END), 0) * (MAX(hi) - MAX(lo)) / ${w}.0 AS lo, MAX(lo) + (COALESCE(MAX(CASE WHEN fv >= 0.0 THEN k END), 0) + 1) * (MAX(hi) - MAX(lo)) / ${w}.0 AS hi FROM (SELECT a.${rid}, a.up, a.s0, a.lo, a.hi, gs.k, SUM(b.amount * pow(a.lo + gs.k * (a.hi - a.lo) / ${w}.0, -b.yrs)) AS fv FROM ${prev} AS a JOIN ${fl} AS b ON a.${rid} = b.${rid} CROSS JOIN generate_series(1, ${w - 1}) AS gs(k) GROUP BY a.${rid}, a.up, a.s0, a.lo, a.hi, gs.k) AS s GROUP BY ${rid}` });
    step(b0, b1, 256); step(b1, b2, 256); step(b2, b3, 16);
    addCte({ name: b4g, sql: `SELECT a.${rid}, a.up, a.s0, a.lo, a.hi, gs.k, SUM(b.amount * pow(a.lo + gs.k * (a.hi - a.lo) / 1024.0, -b.yrs)) AS fv FROM ${b3} AS a JOIN ${fl} AS b ON a.${rid} = b.${rid} CROSS JOIN generate_series(0, 1023) AS gs(k) GROUP BY a.${rid}, a.up, a.s0, a.lo, a.hi, gs.k` });
    addCte({ name: b4k, sql: `SELECT ${rid}, COALESCE(MAX(CASE WHEN fv >= 0.0 THEN k END), 0) AS ks FROM ${b4g} GROUP BY ${rid}` });
    addCte({ name: b4, sql: `SELECT ${rid}, v FROM (SELECT g.${rid}, CASE WHEN g.up THEN g.lo + ((k.ks / CAST(pow(2, 10 - s.s) AS BIGINT)) * CAST(pow(2, 10 - s.s) AS BIGINT) + CAST(pow(2, 10 - s.s) AS BIGINT)) * (g.hi - g.lo) / 1024.0 ELSE g.lo + ((k.ks / CAST(pow(2, 10 - s.s) AS BIGINT)) * CAST(pow(2, 10 - s.s) AS BIGINT)) * (g.hi - g.lo) / 1024.0 END AS v, ROW_NUMBER() OVER (PARTITION BY g.${rid} ORDER BY CASE WHEN (CAST(pow(2, 10 - s.s) AS DOUBLE) * (g.hi - g.lo) / 1024.0) < 1e-8 * greatest(1.0, g.lo + ((k.ks / CAST(pow(2, 10 - s.s) AS BIGINT)) * CAST(pow(2, 10 - s.s) AS BIGINT)) * (g.hi - g.lo) / 1024.0) AND abs(g.fv) < 1e-8 * g.s0 THEN 0 ELSE 1 END, s.s) AS rn FROM ${b4g} AS g JOIN ${b4k} AS k ON g.${rid} = k.${rid} CROSS JOIN generate_series(1, 10) AS s(s) WHERE g.k = (k.ks / CAST(pow(2, 10 - s.s) AS BIGINT)) * CAST(pow(2, 10 - s.s) AS BIGINT)) AS t WHERE rn = 1` });
    addCte({ name: res, sql: `SELECT a.${rid}, COALESCE(b.v - 1.0, a.fail) AS val FROM ${s0} AS a LEFT JOIN ${b4} AS b ON a.${rid} = b.${rid}` });
    return { cte: res, col: 'val', recursive: false };
  }
  // One order of the ordered aggregates in a SELECT (plan-sql: aggregate): DataFusion refuses
  // two ("Conflicting ordering requirements in aggregate functions is not supported").
  oneAggOrder = true;
  // Text as Power BI compares it equal: its ASCII letters upper, the others as they are.
  asciiUpper(sql, v) { return typeof v === 'string' ? this.str(v.replace(/[a-z]+/g, m => m.toUpperCase())) : `translate(${sql}, 'abcdefghijklmnopqrstuvwxyz', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')`; }
  foldText(sql) { return this.asciiUpper(sql); }
  firstOf(sql, order) { return `substr(MIN(CASE WHEN ${sql} IS NOT NULL THEN CONCAT(lpad(CAST(${order} AS VARCHAR), 19, '0'), ${sql}) END), 20)`; }

  // Text in Power BI's order (text-key.js): ORDER BY, MIN and MAX, < and >.
  textSortKey(sql) { return textKey(sql, { ref: true, translate: true }); }
  textMinMax(fn, x, key, e) { return textMinMax((f, v, o) => this.agg(f, v, o), fn, x, key, e); }
  standard(name, a, nodes, t, scalar) {
    const [x, y, z] = a;
    switch (name) {
      // DataFusion computes a CASE's branch no row takes too, and a position below 1 is an error.
      case 'split_part': return `split_part(${x}, ${y}, CAST(greatest(${z}, 1) AS INTEGER))`;
      case 'add_microseconds': return `(CAST(${x} AS TIMESTAMP) + CAST(CONCAT(CAST(CAST(${y} AS BIGINT) AS VARCHAR), ' microseconds') AS INTERVAL))`;
      case 'idiv': return `(CAST(${x} AS BIGINT) / CAST(${y} AS BIGINT))`;
    }
    return super.standard(name, a, nodes, t, scalar);
  }

  // Collapse PATH()'s 6-level doubling CTE chain (2^6 = 64 inlined table scans per read on
  // DataFusion, which does not materialize CTEs) into a single WITH RECURSIVE CTE.
  rewriteCtes(ctes, alias) {
    const stepRe = /^SELECT (_c\d+) AS (_c\d+), (_c\d+) AS (_c\d+), \(COALESCE\(\((_c\d+) \|\| '\|'\), ''\) \|\| (_c\d+)\) AS (_c\d+), \(\((_c\d+) \+ CASE WHEN \(\((_c\d+) IS NOT NULL\) AND \((_c\d+) IS NULL\)\) THEN 1 ELSE 0 END\) \+ COALESCE\((_c\d+), 0\)\) AS (_c\d+) FROM \(SELECT [^)]+ FROM ([vw]\d+)\) AS \w+ LEFT JOIN \(SELECT [^)]+ FROM ([vw]\d+)\) AS \w+ ON \(_c\d+ = _c\d+\)$/;
    const baseRe = /^SELECT (_c\d+|[^,]+) AS (_c\d+), (_c\d+|[^,]+) AS (_c\d+), [^,]+ AS (_c\d+), 0 AS (_c\d+) FROM /;
    const byName = new Map(ctes.map((c, i) => [c.name, i]));
    const chains = new Map(); // endIdx -> { baseIdx, members, outCols }
    for (let i = 0; i < ctes.length; i++) {
      const m = stepRe.exec(ctes[i].sql);
      if (!m || m[13] !== m[14]) continue;
      const prevIdx = byName.get(m[13]);
      if (prevIdx == null) continue;
      const prev = chains.get(prevIdx);
      const outCols = [m[2], m[4], m[7], m[12]];
      if (prev) {
        chains.delete(prevIdx);
        chains.set(i, { baseIdx: prev.baseIdx, members: [...prev.members, i], outCols });
      } else if (baseRe.test(ctes[prevIdx].sql)) {
        chains.set(i, { baseIdx: prevIdx, members: [i], outCols });
      }
    }
    let changed = false;
    const drop = new Set();
    for (const [endIdx, ch] of chains) {
      if (ch.members.length < 3) continue;
      const bm = baseRe.exec(ctes[ch.baseIdx].sql);
      if (!bm) continue;
      const [bk, ba, bs, bbad] = [bm[2], bm[4], bm[5], bm[6]];
      const [ok, oa, os, obad] = ch.outCols;
      const baseName = ctes[ch.baseIdx].name;
      const rec = alias('pr');
      const recCte = {
        name: `${rec}(lvl, k, a, s, bad)`,
        sql: `SELECT 0, ${bk}, ${ba}, ${bs}, ${bbad} FROM ${baseName} UNION ALL SELECT r.lvl + 1, r.k, e.${ba}, CASE WHEN e.${bk} IS NOT NULL THEN e.${bs} || '|' || r.s ELSE r.s END, r.bad + CASE WHEN r.a IS NOT NULL AND e.${bk} IS NULL THEN 1 ELSE 0 END FROM ${rec} AS r LEFT JOIN ${baseName} AS e ON e.${bk} = r.a WHERE r.a IS NOT NULL AND r.bad = 0 AND r.lvl < 64`,
      };
      // Replace intermediate members with nothing, keep endIdx with the recursive output.
      for (const idx of ch.members.slice(0, -1)) drop.add(idx);
      ctes[endIdx] = {
        name: ctes[endIdx].name,
        sql: `SELECT k AS ${ok}, a AS ${oa}, s AS ${os}, bad AS ${obad} FROM (SELECT *, ROW_NUMBER() OVER (PARTITION BY k ORDER BY lvl DESC) AS _rn FROM ${rec}) AS _t WHERE _rn = 1`,
        _insertBefore: recCte,
      };
      changed = true;
    }
    if (!changed) return false;
    const out = [];
    for (let i = 0; i < ctes.length; i++) {
      if (drop.has(i)) continue;
      if (ctes[i]._insertBefore) { out.push(ctes[i]._insertBefore); delete ctes[i]._insertBefore; }
      out.push(ctes[i]);
    }
    ctes.length = 0;
    ctes.push(...out);
    return true;
  }

  // DataFusion's physical planner rejects EXISTS inside OR (even uncorrelated): rewrite as scalar COUNT(*) > 0.
  existsSql(rel) { return `(SELECT COUNT(*) > 0 FROM (${rel}) AS _ex)`; }
  type(t) { return t === 'string' ? 'VARCHAR' : t === 'double' ? 'DOUBLE' : super.type(t); }
  // DataFusion coerces DECIMAL compared/combined with DOUBLE to DECIMAL, losing precision (8.14 != 8.14e0).
  operand(sql, from, to) { return from === 'decimal' && to === 'double' ? `CAST(${sql} AS DOUBLE)` : sql; }
  // DataFusion's to_char takes dates/timestamps only (no DOUBLE): General Number (15 significant
  // digits, no trailing .0, scientific notation past [-4, 14]).
  text(sql, t) {
    return t === 'double' || t === 'decimal' ? dfGeneralNumber(sql, t) : super.text(sql, t);
  }
  // Text to a number or a date: TRY_CAST, DataFusion folding a CASE's untaken branches too
  // (CAST('abc' AS DOUBLE) fails its optimizer; the plan tests the text itself).
  cast(sql, t, from) {
    // (A date and a time of minutes alone, 2024-02-29 13:45, read with its seconds: DataFusion's
    // parser wants them.)
    if (from === 'string' && (t === 'datetime' || t === 'date')) {
      return `TRY_CAST(CASE WHEN regexp_like(${sql}, '^[0-9]{4}-[0-9]{2}-[0-9]{2}[ T][0-9]{1,2}:[0-9]{2}$') THEN ${sql} || ':00' ELSE ${sql} END AS ${this.type(t)})`;
    }
    if ((from === 'string' || from === 'variant') && ['int', 'double', 'decimal'].includes(t)) return `TRY_CAST(${sql} AS ${this.type(t)})`;
    // A number to a whole number or fixed decimal rounded half away from zero, as DAX (DataFusion's CAST truncates).
    if (t === 'int' && (from === 'double' || from === 'decimal')) return `CAST(round(CAST(${sql} AS DOUBLE)) AS BIGINT)`;
    if (t === 'decimal' && (from === 'double' || from === 'decimal')) return `CAST(round(CAST(${sql} AS DOUBLE) * 10000) / 10000 AS DECIMAL(19,4))`;
    return super.cast(sql, t, from);
  }

  // A DAX error: its message of a column of the row (an empty text of its condition after it), not
  // a constant. DataFusion 56 evaluates a CASE's THEN on an empty batch (case.rs expr_or_expr: no
  // row false, "all true"), a constant there as one value, which the failing cast raises: an error
  // a branch no row takes raised (measures-average-mw-at-hour, fuzz-0037).
  err(msg, t = 'double', when) {
    return super.err(`(${msg} || left(CAST(random() AS VARCHAR), 0))`, t, when);
  }

  // generate_series takes constants only: bounds of a row (CALENDARAUTO's) the steps of a series
  // of constants (SERIES_STEPS at most) that the bounds keep.
  series(start, end, step, t) {
    const constant = v => /^\(*-?[\d.]+\)*$|^(DATE|TIMESTAMP) '[^']*'$/.test(String(v).trim());
    if (![start, end, step].every(constant)) {
      const n = t === 'datetime' ? `(${days(end)} - ${days(start)}) / ${int(step)}` : `floor(CAST((${end}) - (${start}) AS DOUBLE) / (${step}))`;
      const v = t === 'datetime' ? `CAST(CAST(${start} AS DATE) + ${every(`value * ${int(step)}`, 'days')} AS DATE)` : `${start} + ${step} * value`;
      return `(SELECT ${v} AS v FROM generate_series(0, ${SERIES_STEPS}) WHERE value <= ${n})`;
    }
    if (t === 'datetime') return `(SELECT CAST(value AS DATE) AS v FROM generate_series(CAST(${start} AS TIMESTAMP), CAST(${end} AS TIMESTAMP), ${every(int(step), 'days')}))`;
    if (t === 'int') return `(SELECT value AS v FROM generate_series(CAST(${start} AS BIGINT), CAST(${end} AS BIGINT), CAST(${step} AS BIGINT)))`;
    // A step with a fraction: start + step * i.
    return `(SELECT ${start} + ${step} * value AS v FROM generate_series(0, CAST(floor(CAST((${end}) - (${start}) AS DOUBLE) / (${step})) AS BIGINT)))`;
  }

  // Text as a number (VALUE / implicit coercion): plain numbers, $, commas, (neg), dates, times.
  parseNumber(x) {
    const t = `trim(${x})`;
    const s = `replace(replace(${t}, ',', ''), '$', '')`;
    const isNeg = `(left(${s}, 1) = '(' AND right(${s}, 1) = ')')`;
    const inner = `CASE WHEN ${isNeg} THEN substr(${s}, 2, GREATEST(length(${s}) - 2, 0)) ELSE ${s} END`;
    const num = `TRY_CAST(${inner} AS DOUBLE)`;
    const d = this.parseDatetime(t);
    const serial = `(EXTRACT(EPOCH FROM ${d}) / 86400.0 + 25569.0)`;
    const h = `TRY_CAST(split_part(${t}, ':', 1) AS INTEGER)`, m = `TRY_CAST(split_part(split_part(${t}, ':', 2), ' ', 1) AS INTEGER)`;
    const sec = `COALESCE(TRY_CAST(split_part(split_part(${t}, ':', 3), ' ', 1) AS INTEGER), 0)`;
    const pm = `regexp_like(${t}, '[Pp][Mm]$')`, am = `regexp_like(${t}, '[Aa][Mm]$')`;
    const hr = `CASE WHEN ${pm} AND ${h} < 12 THEN ${h} + 12 WHEN ${am} AND ${h} = 12 THEN 0 ELSE ${h} END`;
    const tm = `(CAST(${hr} * 3600 + ${m} * 60 + ${sec} AS DOUBLE) / 86400.0)`;
    return `CASE WHEN ${x} IS NULL THEN NULL WHEN ${num} IS NOT NULL THEN CASE WHEN ${isNeg} THEN -(${num}) ELSE ${num} END WHEN regexp_like(${t}, '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}$|^[0-9]{1,2}/[0-9]{1,2}/[0-9]{4}$') THEN ${serial} WHEN regexp_like(${t}, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})? ?([AaPp][Mm])?$') THEN ${tm} END`;
  }

  // Text as a date and time (ISO, YYYY/M/D, M/D/YYYY, M/D/YY, Month D[,] YYYY, D[- ]Mon[- ]YYYY, Month YYYY, time-only):
  // normalized to YYYY-MM-DD[ HH:MM:SS] and parsed via TRY_CAST so invalid dates return NULL.
  parseDatetime(x) {
    const t = `trim(${x})`;
    const pad2 = s => `lpad(${s}, 2, '0')`;
    const mon = s => `(CASE lower(left(${s}, 3)) WHEN 'jan' THEN '01' WHEN 'feb' THEN '02' WHEN 'mar' THEN '03' WHEN 'apr' THEN '04' WHEN 'may' THEN '05' WHEN 'jun' THEN '06' WHEN 'jul' THEN '07' WHEN 'aug' THEN '08' WHEN 'sep' THEN '09' WHEN 'oct' THEN '10' WHEN 'nov' THEN '11' WHEN 'dec' THEN '12' END)`;
    const dpart = `split_part(${t}, ' ', 1)`, rest = `CASE WHEN strpos(${t}, ' ') > 0 THEN substr(${t}, strpos(${t}, ' ')) ELSE '' END`;
    const y4 = `CASE WHEN length(split_part(${dpart}, '/', 3)) = 2 THEN CONCAT(CASE WHEN TRY_CAST(split_part(${dpart}, '/', 3) AS INTEGER) < 50 THEN '20' ELSE '19' END, split_part(${dpart}, '/', 3)) ELSE split_part(${dpart}, '/', 3) END`;
    const mdy = `CASE WHEN regexp_like(${t}, '^[0-9]{1,2}/[0-9]{1,2}/[0-9]{2,4}($| )') THEN CONCAT(${y4}, '-', ${pad2(`split_part(${dpart}, '/', 1)`)}, '-', ${pad2(`split_part(${dpart}, '/', 2)`)}, ${rest}) END`;
    const ymdS = `CASE WHEN regexp_like(${t}, '^[0-9]{4}/[0-9]{1,2}/[0-9]{1,2}($| )') THEN CONCAT(split_part(${dpart}, '/', 1), '-', ${pad2(`split_part(${dpart}, '/', 2)`)}, '-', ${pad2(`split_part(${dpart}, '/', 3)`)}, ${rest}) END`;
    const iso = `CASE WHEN regexp_like(${t}, '^[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}($|[ T])') THEN CONCAT(split_part(${dpart}, '-', 1), '-', ${pad2(`split_part(${dpart}, '-', 2)`)}, '-', ${pad2(`split_part(${dpart}, '-', 3)`)}, ${rest}) END`;
    const monDY = `CASE WHEN regexp_like(${t}, '^[A-Za-z]{3,9} [0-9]{1,2},? [0-9]{4}($| )') THEN CONCAT(split_part(replace(${t}, ',', ''), ' ', 3), '-', ${mon(`split_part(${t}, ' ', 1)`)}, '-', ${pad2(`split_part(replace(${t}, ',', ''), ' ', 2)`)}) END`;
    const dMonY = `CASE WHEN regexp_like(${t}, '^[0-9]{1,2}[- ][A-Za-z]{3,9}[- ][0-9]{4}$') THEN CONCAT(split_part(replace(${t}, '-', ' '), ' ', 3), '-', ${mon(`split_part(replace(${t}, '-', ' '), ' ', 2)`)}, '-', ${pad2(`split_part(replace(${t}, '-', ' '), ' ', 1)`)}) END`;
    const monY = `CASE WHEN regexp_like(${t}, '^[A-Za-z]{3,9} [0-9]{4}$') THEN CONCAT(split_part(${t}, ' ', 2), '-', ${mon(`split_part(${t}, ' ', 1)`)}, '-01') END`;
    const norm = `COALESCE(${mdy}, ${ymdS}, ${iso}, ${monDY}, ${dMonY}, ${monY}, ${t})`;
    const withSec = `CASE WHEN regexp_like(${norm}, '^[0-9]{4}-[0-9]{2}-[0-9]{2}[ T][0-9]{1,2}:[0-9]{2}$') THEN ${norm} || ':00' ELSE ${norm} END`;
    return `CASE WHEN regexp_like(${t}, '^[0-9]{1,2}:[0-9]{2}(:[0-9]{2})?( ?[AaPp][Mm])?$') THEN TIMESTAMP '1899-12-30' ELSE TRY_CAST(${withSec} AS TIMESTAMP) END`;
  }

  networkdays(name, [x, y, z, h]) {
    const day = v => `CAST(CAST(COALESCE(${v}, DATE '1899-12-30') AS DATE) AS BIGINT)`;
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
    return `CASE WHEN ${x} IS NULL AND ${y} IS NULL THEN NULL ELSE CAST(CASE WHEN ${s} > ${e} THEN -1 ELSE 1 END * ((CAST(${d} AS BIGINT) / 7) * (${week}) + ${rem} - COALESCE(${h ?? '0'}, 0)) AS BIGINT) END`;
  }

  fn(name, a, nodes = []) {
    const [x, y, z] = a;
    if (name === 'format_number') return formatNumber(a[0], JSON.parse(nodes[1].v), nodes[0]?.t);
    if (name === 'dax_format_number') return formatNumber(a[0], JSON.parse(nodes[1].v), nodes[0]?.t, nodes[2]?.v);
    if (name === 'format_date') return formatDate(a[0], JSON.parse(nodes[1].v));
    if (name === 'dax_format_date') return formatDate(a[0], JSON.parse(nodes[1].v), nodes[2]?.v);
    if (name === 'general_number') return dfGeneralNumber(a[0], nodes[0]?.t, false);
    if (name === 'parse_number') return this.parseNumber(a[0]);
    if (name === 'parse_datetime') return this.parseDatetime(a[0]);
    if (name === 'dax_gcd' || name === 'dax_lcm') return `${name.slice(4)}(CAST(${x} AS BIGINT), CAST(${y} AS BIGINT))`;
    if (name === 'dax_rand') return 'random()';
    if (name === 'dax_randbetween') return `CAST(floor(random() * (${y} - ${x} + 1)) + ${x} AS BIGINT)`;
    if (name === 'dax_networkdays' || name === 'dax_holiday_workday') return this.networkdays(name, a);
    if (name === 'dax_hash') {
      const h = `md5(CONCAT(${a.map((v, i) => {
        const t = nodes[i]?.t ?? 'variant';
        const s = t === 'string' ? `rtrim(lower(${v}), ' ')` : `CAST(${v} AS VARCHAR)`;
        return `${this.str(t)}, CASE WHEN ${v} IS NULL THEN 'n' ELSE 'v' || ${s} END`;
      }).join(", chr(31), ")}))`;
      // First 15 hex nibbles (60 bits) as a non-negative BIGINT.
      return `(${Array.from({ length: 15 }, (_, i) => `(CAST(strpos('0123456789abcdef', substr(${h}, ${i + 1}, 1)) - 1 AS BIGINT) * ${16n ** BigInt(14 - i)}n)`.replace(/n\)$/, ')')).join(' + ')})`;
    }
    if (name.startsWith('dax_')) { const m = polarsMath(name, a, { ops: true, ref: true }) ?? polarsStatisticalSQL(name, a, { df: true }) ?? datafusionFinancialSQL(name, a, nodes) ?? financialSQL(name, a, nodes, { inline: true, fns: FINANCIAL, dates: DATAFUSION_DATES }); if (m != null) return m; }
    switch (name) {
      case 'isnan': return `isnan(CAST(${x} AS DOUBLE))`;
      case 'now': case 'utcnow': return 'CAST(now() AS TIMESTAMP)';
      case 'utctoday': return 'CAST(now() AS DATE)';
      case 'log10': return `log10(${x})`;
      // (arrow.js: the characters whose upper case is more than one kept out, by translate.)
      case 'upper': {
        const keep = [...KEEP_UPPER, 'ŉ', 'ǰ', 'ẖ', 'ẗ', 'ẘ', 'ẙ', 'ẚ'], marks = keep.map((_, i) => String.fromCharCode(0xE000 + i)).join('');
        return `translate(upper(translate(${x}, '${keep.join('')}', '${marks}')), '${marks}', '${keep.join('')}')`;
      }
      // LEN in UTF-16 units, as DAX counts (a character past U+FFFF is two).
      case 'len': return `(length(${x}) + length(regexp_replace(${x}, '[^\\x{10000}-\\x{10FFFF}]', '', 'g')))`;
      case 'sign': return `signum(${x})`;
      case 'round': {
        const n = nodes[1];
        if (n?.k === 'lit' && Number.isInteger(n.v)) return `round(CAST(${x} AS DOUBLE), ${n.v})`;
        return `(round(CAST(${x} AS DOUBLE) * power(10, ${y})) / power(10, ${y}))`;
      }
      case 'median': return `median(${x})`;
      case 'eomonth': return `CAST(date_trunc('month', ${x} + ${every(int(y), 'months')}) + INTERVAL '1 month' - INTERVAL '1 day' AS DATE)`;
      case 'add_interval': {
        const u = unit(z);
        const asDate = v => (nodes[0]?.t === 'date' ? `CAST(${v} AS DATE)` : v);
        if (u === 'DAY') return asDate(`(${x} + ${every(int(y), 'days')})`);
        if (u === 'WEEK') return asDate(`(${x} + ${every(`7 * ${int(y)}`, 'days')})`);
        if (u === 'MONTH' || u === 'QUARTER' || u === 'YEAR') return asDate(`(${x} + ${every(`${u === 'YEAR' ? 12 : u === 'QUARTER' ? 3 : 1} * ${int(y)}`, 'months')})`);
        if (u === 'SECOND') return `(${x} + ${every(`CAST(round(CAST(${y} AS DOUBLE) * 1000000) AS BIGINT)`, 'microseconds')})`;
        return `(${x} + ${every(int(y), u.toLowerCase() + 's')})`;
      }
      // The boundaries crossed from x to y; days as the days since 1970, weeks from Sunday.
      case 'datediff': {
        const u = unit(z), Y = v => part('YEAR', v);
        if (u === 'DAY') return `(${days(y)} - ${days(x)})`;
        if (u === 'WEEK') return `CAST(((${days(y)} - ${part('DOW', y)}) - (${days(x)} - ${part('DOW', x)})) / 7 AS BIGINT)`;
        if (u === 'MONTH') return `((${Y(y)} - ${Y(x)}) * 12 + ${part('MONTH', y)} - ${part('MONTH', x)})`;
        if (u === 'QUARTER') return `((${Y(y)} - ${Y(x)}) * 4 + ${part('QUARTER', y)} - ${part('QUARTER', x)})`;
        if (u === 'YEAR') return `(${Y(y)} - ${Y(x)})`;
        const n = u === 'HOUR' ? 3600 : u === 'MINUTE' ? 60 : 1;
        return `CAST((date_part('epoch', date_trunc('${u.toLowerCase()}', ${y})) - date_part('epoch', date_trunc('${u.toLowerCase()}', ${x}))) / ${n} AS BIGINT)`;
      }
      case 'year': case 'month': case 'day': case 'hour': case 'minute': case 'quarter': return part(name, x);
    }
    return super.fn(name, a, nodes);
  }

  agg(fn, x, extra = {}) {
    // Disambiguate exact vs non-exact SUM/AVG of the same expression in one SELECT: DataFusion
    // strips CAST() when naming aggregate columns, colliding "sum(x)" with "sum(CAST(x AS DECIMAL))".
    if ((fn === 'sum' || fn === 'avg') && extra.t === 'double' && extra.exact) {
      const f = extra.filter ? ` FILTER (WHERE ${extra.filter})` : '';
      return `CAST(${fn.toUpperCase()}(CAST(${x} + 0.0 AS DECIMAL(38,15)))${f} AS DOUBLE PRECISION)`;
    }
    if (fn === 'median') return `median(${x})${extra.filter ? ` FILTER (WHERE ${extra.filter})` : ''}`;
    return super.agg(fn, x, extra);
  }
}

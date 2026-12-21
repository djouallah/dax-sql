// OSSIE_SQL_2026 expression conformance cases over the model files and data/items.csv.
// One atomic case per OSSIE_SQL_2026 field or metric expression (plus SQL queries) so
// every engine's conformance table pinpoints exact function-level passes and misses.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

export const DATA_DIR = fileURLToPath(new URL('./data', import.meta.url));

const read = name => parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
export const MODEL = {
  'expressions.ossie.yaml': read('expressions.ossie.yaml'),
  'related-filter.ossie.yaml': read('related-filter.ossie.yaml'),
};
const ds = MODEL['expressions.ossie.yaml'].datasets[0];
const fieldSql = new Map(ds.fields.map(f => [f.name, f.expression.sql]));
const metricSql = new Map(ds.metrics.map(m => [m.name, m.expression.sql]));
const relatedSql = new Map(MODEL['related-filter.ossie.yaml'].metrics.map(m => [m.name, m.expression.dialects[0].expression]));

// Half-away-from-zero ROUND(x, d) matching OSSIE_SQL_2026 Numeric Semantics (apache/ossie#687).
const roundHalfAway = (x, d) => {
  const f = 10 ** d;
  return `(CASE WHEN ${x} IS NULL THEN NULL ELSE SIGN(${x}) * FLOOR(ABS(${x}) * ${f} + 0.5) / ${f} END)`;
};

const fieldCase = (group, name, refExpr) => ({
  id: `${group}/${name}`,
  group,
  ossieSql: fieldSql.get(name),
  dax: `EVALUATE SELECTCOLUMNS('items', "id", 'items'[id], "v", 'items'[${name}]) ORDER BY [id]`,
  referenceSql: `SELECT id, ${refExpr} FROM items ORDER BY id`,
});

const metricCase = (group, name, refExpr) => ({
  id: `${group}/${name}`,
  group,
  ossieSql: metricSql.get(name),
  sql: `SELECT grp, AGG(${name}) AS v FROM ossie_expr.items GROUP BY grp ORDER BY grp`,
  referenceSql: `SELECT grp, ${refExpr} FROM items GROUP BY grp ORDER BY grp`,
});

const relatedCase = (name, sql, referenceSql) => ({
  id: `related-filter/${name}`,
  group: 'related-filter',
  ossieSql: relatedSql.get(name),
  sql,
  referenceSql,
});
const parentJoin = 'FROM items LEFT JOIN items AS p ON items.n = p.id';

const queryCase = (name, sql, referenceSql) => ({
  id: `query/${name}`, group: 'query', ossieSql: sql, sql, referenceSql,
});

export const CASES = [
  // --- Strings: manipulation, search, pattern matching, regex (33) ---
  fieldCase('string', 'f_sub3', 'SUBSTRING(s, 2, 3)'),
  fieldCase('string', 'f_sub2', 'SUBSTRING(s, 3)'),
  fieldCase('string', 'f_sub_ff', 'SUBSTRING(s FROM 2 FOR 3)'),
  fieldCase('string', 'f_sub_f', 'SUBSTRING(s FROM 3)'),
  fieldCase('string', 'f_substr', 'SUBSTR(s, 1, 2)'),
  fieldCase('string', 'f_upper', 'UPPER(s)'),
  fieldCase('string', 'f_lower', 'LOWER(s)'),
  fieldCase('string', 'f_len', 'LENGTH(s)'),
  fieldCase('string', 'f_trim', 'TRIM(s)'),
  fieldCase('string', 'f_ltrim', 'LTRIM(s)'),
  fieldCase('string', 'f_rtrim', 'RTRIM(s)'),
  fieldCase('string', 'f_trim_both', "TRIM(BOTH 'x' FROM TRIM(s))"),
  fieldCase('string', 'f_trim_lead', "TRIM(LEADING 'x' FROM TRIM(s))"),
  fieldCase('string', 'f_trim_trail', "TRIM(TRAILING 'x' FROM TRIM(s))"),
  fieldCase('string', 'f_left', 'LEFT(TRIM(s), 3)'),
  fieldCase('string', 'f_right', 'RIGHT(TRIM(s), 3)'),
  fieldCase('string', 'f_replace', "REPLACE(TRIM(s), 'a', 'X')"),
  fieldCase('string', 'f_concat', "CONCAT('[', TRIM(s), ']')"),
  fieldCase('string', 'f_pipe', "TRIM(s) || '!'"),
  fieldCase('string', 'f_split', "SPLIT_PART(TRIM(s), ',', 2)"),
  fieldCase('string', 'f_split_oob', "SPLIT_PART(TRIM(s), ',', 9)"),
  fieldCase('string', 'f_pos', "POSITION('b' IN TRIM(s))"),
  fieldCase('string', 'f_cidx', "INSTR(TRIM(s), 'b')"),
  fieldCase('string', 'f_contains', "CONTAINS(TRIM(s), 'a1')"),
  fieldCase('string', 'f_starts', "STARTS_WITH(TRIM(s), 'a1')"),
  fieldCase('string', 'f_ends', "ENDS_WITH(TRIM(s), 'c3')"),
  fieldCase('string', 'f_like_p', "TRIM(s) LIKE 'a1%'"),
  fieldCase('string', 'f_like_w', "TRIM(s) LIKE 'a_b%'"),
  fieldCase('string', 'f_ilike_w', "TRIM(s) ILIKE 'A_B%'"),
  fieldCase('string', 'f_rlike', "regexp_matches(s, '[0-9]+')"),
  fieldCase('string', 'f_rext', "CASE WHEN regexp_matches(s, '[0-9]+') THEN regexp_extract(s, '[0-9]+') END"),
  fieldCase('string', 'f_rrep', "regexp_replace(TRIM(s), '[0-9]+', '#', 'g')"),
  fieldCase('string', 'f_rcnt', "CAST(len(regexp_extract_all(s, '[0-9]+')) AS BIGINT)"),

  // --- Conditionals, null handling, predicates (17) ---
  fieldCase('conditional', 'f_coal', "COALESCE(s, 'none')"),
  fieldCase('conditional', 'f_ifnull', "COALESCE(s, 'none')"),
  fieldCase('conditional', 'f_nvl', "COALESCE(s, 'none')"),
  fieldCase('conditional', 'f_nvl2', "CASE WHEN s IS NOT NULL THEN 'yes' ELSE 'no' END"),
  fieldCase('conditional', 'f_zifn', 'COALESCE(n, 0)'),
  fieldCase('conditional', 'f_nifz', 'NULLIF(n, 0)'),
  fieldCase('conditional', 'f_nullif', "NULLIF(TRIM(s), 'Ab123')"),
  fieldCase('conditional', 'f_if', "CASE WHEN COALESCE(n > 0, FALSE) THEN 'pos' ELSE 'nonpos' END"),
  fieldCase('conditional', 'f_iff', "CASE WHEN COALESCE(n < 0, FALSE) THEN 'neg' ELSE 'nonneg' END"),
  fieldCase('conditional', 'f_scase', "CASE grp WHEN 'A' THEN 'Alpha' WHEN 'B' THEN 'Beta' ELSE 'Other' END"),
  fieldCase('conditional', 'f_case', "CASE WHEN n IS NULL THEN 'null' WHEN n = 0 THEN 'zero' ELSE 'nz' END"),
  fieldCase('conditional', 'f_bet', 'n BETWEEN -7 AND 0'),
  fieldCase('conditional', 'f_in', "grp IN ('A', 'B')"),
  fieldCase('conditional', 'f_nin', "grp NOT IN ('A')"),
  fieldCase('conditional', 'f_isd', 's IS DISTINCT FROM NULL'),
  fieldCase('conditional', 'f_isnd', 's IS NOT DISTINCT FROM NULL'),
  fieldCase('conditional', 'f_not', 'CASE WHEN COALESCE(n = 0, TRUE) THEN FALSE ELSE TRUE END'),

  // --- Math & comparison (18) ---
  fieldCase('math', 'f_abs', 'ABS(x)'),
  fieldCase('math', 'f_round', roundHalfAway('x', 1)),
  fieldCase('math', 'f_floor', 'CAST(FLOOR(x) AS BIGINT)'),
  fieldCase('math', 'f_ceil', 'CAST(CEIL(x) AS BIGINT)'),
  fieldCase('math', 'f_ceiling', 'CAST(CEIL(x) AS BIGINT)'),
  fieldCase('math', 'f_trunc', 'TRUNC(x * 10) / 10'),
  fieldCase('math', 'f_mod', 'n % 3'),
  fieldCase('math', 'f_pct', 'n % 3'),
  fieldCase('math', 'f_sign', 'CAST(SIGN(n) AS BIGINT)'),
  fieldCase('math', 'f_pow', 'POWER(ABS(n), 2)'),
  fieldCase('math', 'f_sqrt', 'ROUND(SQRT(ABS(n)), 6)'),
  fieldCase('math', 'f_exp', 'ROUND(EXP(0), 4)'),
  fieldCase('math', 'f_ln', 'ROUND(LN(EXP(1)), 4)'),
  fieldCase('math', 'f_log', 'ROUND(LN(8) / LN(2), 4)'),
  fieldCase('math', 'f_log10', 'ROUND(LOG10(100), 4)'),
  fieldCase('math', 'f_pi', 'ROUND(PI(), 6)'),
  fieldCase('math', 'f_great', 'CASE WHEN x IS NULL OR y IS NULL THEN NULL ELSE GREATEST(x, y) END'),
  fieldCase('math', 'f_least', 'CASE WHEN x IS NULL OR y IS NULL THEN NULL ELSE LEAST(x, y, 5) END'),

  // --- Trigonometric (7) ---
  fieldCase('trig', 'f_sin', 'ROUND(SIN(RADIANS(30)), 6)'),
  fieldCase('trig', 'f_cos', 'ROUND(COS(RADIANS(60)), 6)'),
  fieldCase('trig', 'f_tan', 'ROUND(TAN(RADIANS(45)), 6)'),
  fieldCase('trig', 'f_asin', 'ROUND(DEGREES(ASIN(0.5)), 4)'),
  fieldCase('trig', 'f_acos', 'ROUND(DEGREES(ACOS(0.5)), 4)'),
  fieldCase('trig', 'f_atan', 'ROUND(DEGREES(ATAN(1)), 4)'),
  fieldCase('trig', 'f_atan2', 'CASE WHEN x IS NULL OR y IS NULL THEN NULL ELSE ROUND(DEGREES(ATAN2(y, x)), 4) END'),

  // --- Date / time & casts (44) ---
  fieldCase('date', 'f_year', 'YEAR(d)'),
  fieldCase('date', 'f_qtr', 'QUARTER(d)'),
  fieldCase('date', 'f_mon', 'MONTH(d)'),
  fieldCase('date', 'f_day', 'DAY(d)'),
  fieldCase('date', 'f_doy', 'DAYOFYEAR(d)'),
  fieldCase('date', 'f_dow', 'ISODOW(d)'),
  fieldCase('date', 'f_wk', 'WEEKOFYEAR(d)'),
  fieldCase('date', 'f_hr', 'HOUR(ts)'),
  fieldCase('date', 'f_min', 'MINUTE(ts)'),
  fieldCase('date', 'f_sec', 'SECOND(ts)'),
  fieldCase('date', 'f_ms', 'CASE WHEN ts IS NULL THEN NULL ELSE CAST(EXTRACT(MILLISECOND FROM ts) AS BIGINT) % 1000 END'),
  fieldCase('date', 'f_ty', "CAST(DATE_TRUNC('year', d) AS DATE)"),
  fieldCase('date', 'f_tq', "CAST(DATE_TRUNC('quarter', d) AS DATE)"),
  fieldCase('date', 'f_tm', "CAST(DATE_TRUNC('month', d) AS DATE)"),
  fieldCase('date', 'f_tw', "CAST(DATE_TRUNC('week', d) AS DATE)"),
  fieldCase('date', 'f_td', "CAST(DATE_TRUNC('day', ts) AS DATE)"),
  fieldCase('date', 'f_th', "DATE_TRUNC('hour', ts)"),
  fieldCase('date', 'f_tmin', "DATE_TRUNC('minute', ts)"),
  fieldCase('date', 'f_tsec', "DATE_TRUNC('second', ts)"),
  fieldCase('date', 'f_dadd_d', 'CAST(d + INTERVAL 7 DAY AS DATE)'),
  fieldCase('date', 'f_dadd_m', 'CAST(d + INTERVAL 1 MONTH AS DATE)'),
  fieldCase('date', 'f_ddiff_d', "DATE_DIFF('day', DATE '2024-01-01', d)"),
  fieldCase('date', 'f_ddiff_w', "DATE_DIFF('day', DATE_TRUNC('week', DATE '2024-01-01'), DATE_TRUNC('week', d)) // 7"),
  fieldCase('date', 'f_ddiff_m', "DATE_DIFF('month', DATE '2024-01-01', d)"),
  fieldCase('date', 'f_day_null', 'CAST(NULL AS BIGINT)'),
  fieldCase('date', 'f_ext_day_null', 'CAST(NULL AS BIGINT)'),
  fieldCase('date', 'f_trunc_null', 'CAST(NULL AS DATE)'),
  fieldCase('date', 'f_ddiff_null', 'CAST(NULL AS BIGINT)'),
  fieldCase('date', 'f_todate', "DATE '2024-03-15'"),
  fieldCase('date', 'f_todate_f', "CAST(STRPTIME(dstr, '%d/%m/%Y') AS DATE)"),
  fieldCase('date', 'f_tots', "TIMESTAMP '2024-03-15 10:30:00'"),
  fieldCase('date', 'f_tots_f', "TIMESTAMP '2024-01-15 14:30:05'"),
  fieldCase('date', 'f_tchar', "STRFTIME(ts, '%Y-%m-%d %H:%M:%S')"),
  fieldCase('date', 'f_tchar12', "STRFTIME(ts, '%b %d, %Y %I:%M %p')"),
  fieldCase('cast', 'f_cast_v', 'CAST(n AS VARCHAR)'),
  fieldCase('cast', 'f_cast_d', 'CAST(ts AS DATE)'),
  fieldCase('cast', 'f_cast_t', "CASE WHEN tstr IS NULL THEN NULL ELSE DATE '1899-12-30' + CAST(tstr AS TIME) END"),
  fieldCase('cast', 'f_cast_ntz', "TIMESTAMP '2024-01-15 10:30:00'"),
  fieldCase('cast', 'f_try_i', 'TRY_CAST(TRIM(s) AS BIGINT)'),
  fieldCase('date', 'f_lit_ts', "TIMESTAMP '2024-01-15 10:30:00'"),
  fieldCase('date', 'f_lit_t', "TIMESTAMP '1899-12-30 10:30:00'"),
  fieldCase('date', 'f_curd_ok', '0'),
  fieldCase('date', 'f_curts_ok', '0'),
  fieldCase('date', 'f_curt_ok', 'TRUE'),

  // --- Window functions (16) ---
  fieldCase('window', 'w_rn', 'ROW_NUMBER() OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST)'),
  fieldCase('window', 'w_rank', 'RANK() OVER (PARTITION BY grp ORDER BY x ASC NULLS LAST)'),
  fieldCase('window', 'w_drank', 'DENSE_RANK() OVER (PARTITION BY grp ORDER BY x ASC NULLS LAST)'),
  fieldCase('window', 'w_ntile', 'NTILE(2) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST)'),
  fieldCase('window', 'w_prank', 'PERCENT_RANK() OVER (PARTITION BY grp ORDER BY x ASC NULLS LAST)'),
  fieldCase('window', 'w_cdist', 'CUME_DIST() OVER (PARTITION BY grp ORDER BY x ASC NULLS LAST)'),
  fieldCase('window', 'w_lag', 'LAG(x) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST)'),
  fieldCase('window', 'w_lag3', 'LAG(x, 1, -99) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST)'),
  fieldCase('window', 'w_lead3', 'LEAD(x, 1, -88) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST)'),
  fieldCase('window', 'w_fv', 'FIRST_VALUE(x) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST)'),
  fieldCase('window', 'w_lv', 'LAST_VALUE(x) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)'),
  fieldCase('window', 'w_nv', 'NTH_VALUE(x, 2) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING)'),
  fieldCase('window', 'w_rsum', 'SUM(x) OVER (PARTITION BY grp ORDER BY id ASC NULLS LAST ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)'),
  fieldCase('window', 'w_rows2', 'SUM(x) OVER (PARTITION BY grp ORDER BY id ROWS BETWEEN 2 PRECEDING AND CURRENT ROW)'),
  fieldCase('window', 'w_psum', 'SUM(x) OVER (PARTITION BY grp)'),
  fieldCase('window', 'w_tsum', 'SUM(x) OVER ()'),

  // --- Aggregates: core, distinct, filtered, stats, percentiles, approximate (24) ---
  metricCase('aggregate', 'm_sum', 'SUM(x)'),
  metricCase('aggregate', 'm_avg', 'AVG(x)'),
  metricCase('aggregate', 'm_min', 'MIN(x)'),
  metricCase('aggregate', 'm_max', 'MAX(x)'),
  metricCase('aggregate', 'm_cnt_star', 'COUNT(*)'),
  metricCase('aggregate', 'm_cnt', 'COUNT(x)'),
  metricCase('aggregate', 'm_cnt_d', 'COUNT(DISTINCT x)'),
  metricCase('aggregate', 'm_sum_d', 'SUM(DISTINCT x)'),
  metricCase('aggregate', 'm_sum_f', 'SUM(x) FILTER (WHERE n > 0)'),
  metricCase('aggregate', 'm_cnt_f', 'COUNT(*) FILTER (WHERE n > 0)'),
  metricCase('aggregate', 'm_cnt_df', 'COUNT(DISTINCT x) FILTER (WHERE x > 10)'),
  metricCase('aggregate', 'm_sd_s', 'STDDEV_SAMP(x)'),
  metricCase('aggregate', 'm_sd_s2', 'STDDEV_SAMP(x)'),
  metricCase('aggregate', 'm_sd_p', 'STDDEV_POP(x)'),
  metricCase('aggregate', 'm_var_s', 'VAR_SAMP(x)'),
  metricCase('aggregate', 'm_var_s2', 'VAR_SAMP(x)'),
  metricCase('aggregate', 'm_var_p', 'VAR_POP(x)'),
  metricCase('aggregate', 'm_med', 'MEDIAN(x)'),
  metricCase('aggregate', 'm_pcont', 'PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x ASC)'),
  metricCase('aggregate', 'm_pcont_d', 'PERCENTILE_CONT(0.25) WITHIN GROUP (ORDER BY x DESC)'),
  metricCase('aggregate', 'm_pdisc', 'PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY x ASC)'),
  metricCase('aggregate', 'm_pdisc_d', 'PERCENTILE_DISC(0.5) WITHIN GROUP (ORDER BY x DESC)'),
  metricCase('aggregate', 'm_apx_dc', 'COUNT(DISTINCT x)'),
  metricCase('aggregate', 'm_apx_p', 'PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY x ASC)'),

  // A dimension predicate belongs to its aggregate, not the query (dax-sql-duckdb#24).
  relatedCase('m_related_sum',
    'SELECT AGG(m_related_sum) FROM ossie_expr GROUP BY ALL',
    `SELECT SUM(items.x) FILTER (WHERE p.grp = 'A') ${parentJoin}`),
  // Over the dataset, SQL retains group C with a zero count even when no row qualifies.
  relatedCase('m_related_count',
    'SELECT items.grp, AGG(m_related_count) FROM ossie_expr.items GROUP BY ALL ORDER BY 1',
    `SELECT items.grp, COUNT(DISTINCT items.x) FILTER (WHERE p.grp = 'A' AND items.x > 10) ${parentJoin} GROUP BY 1 ORDER BY 1`),
  relatedCase('m_related_other',
    'SELECT items.grp, AGG(m_related_other), AGG(m_sum), AGG(m_cnt_star) FROM ossie_expr GROUP BY ALL ORDER BY 1',
    `SELECT items.grp, SUM(items.x) FILTER (WHERE p.s <> 'Ab123'), SUM(items.x), COUNT(*) ${parentJoin} GROUP BY 1 ORDER BY 1`),
  relatedCase('m_related_missing',
    'SELECT parent.grp, AGG(m_related_missing), AGG(m_sum), AGG(m_cnt_star) FROM ossie_expr GROUP BY ALL ORDER BY 1',
    `SELECT p.grp, SUM(items.x) FILTER (WHERE p.s IS NULL), SUM(items.x), COUNT(*) ${parentJoin} GROUP BY 1 ORDER BY 1 NULLS FIRST`),

  // Layer 2 expression cases from apache/ossie#1121 and apache/ossie#1122.
  queryCase('distinct-from',
    'SELECT id, n IS DISTINCT FROM 0 AS nz, 0 IS DISTINCT FROM n AS zn, n IS DISTINCT FROM NULL AS present FROM ossie_expr.items ORDER BY id',
    'SELECT id, n IS DISTINCT FROM 0, 0 IS DISTINCT FROM n, n IS NOT NULL FROM items ORDER BY id'),
  queryCase('distinct-from-filter',
    'SELECT grp FROM ossie_expr.items WHERE n IS DISTINCT FROM 0 ORDER BY grp',
    'SELECT grp FROM items WHERE n IS NULL OR n <> 0 ORDER BY grp'),
  queryCase('literal-prefix-suffix',
    `SELECT id, STARTSWITH(s, 'Ab') AS prefix, STARTSWITH(s, 'A_') AS underscore, STARTSWITH(s, 'A%') AS pct,
       ENDSWITH(s, '3') AS suffix, ENDSWITH(s, '%3') AS pct3 FROM ossie_expr.items ORDER BY id`,
    `SELECT id, starts_with(s, 'Ab'), starts_with(s, 'A_'), starts_with(s, 'A%'),
       ends_with(s, '3'), ends_with(s, '%3') FROM items ORDER BY id`),
  // Layer 2: distinguish the ends trimmed and keep rows whose conversion fails (apache/ossie#1139, apache/ossie#1138).
  queryCase('trim-spaces',
    `SELECT '[' || TRIM('  A  B ') || ']' AS both_ends, '[' || LTRIM('  A  B ') || ']' AS left_end,
       '[' || RTRIM('  A  B ') || ']' AS right_end FROM ossie_expr.items WHERE id = 1`,
    `SELECT '[A  B]', '[A  B ]', '[  A  B]'`),
  queryCase('try-cast',
    `SELECT id, TRY_CAST(CASE WHEN id = 1 THEN '42' WHEN id = 4 THEN s ELSE NULL END AS INTEGER) AS converted
       FROM ossie_expr.items WHERE id IN (1, 4, 8) ORDER BY id`,
    `SELECT id, CASE WHEN id = 1 THEN 42 END FROM items WHERE id IN (1, 4, 8) ORDER BY id`),

  // --- Layer 2 SQL query over calculated field (#47) ---
  {
    id: 'query/group-by-substring',
    group: 'query',
    ossieSql: 'SELECT f_sub3 FROM ossie_expr.items GROUP BY ALL ORDER BY f_sub3 NULLS LAST',
    sql: 'SELECT f_sub3 FROM ossie_expr.items GROUP BY ALL ORDER BY f_sub3 NULLS LAST',
    referenceSql: 'SELECT SUBSTRING(s, 2, 3) AS f_sub3 FROM items GROUP BY ALL ORDER BY f_sub3 NULLS LAST',
  },
];

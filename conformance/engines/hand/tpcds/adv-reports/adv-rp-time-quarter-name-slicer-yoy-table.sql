-- quarters 2025Q4 and 2026Q4 by store state, with a total: revenue, revenue over the same dates a year back
-- (a month's last day also reaches the shifted month's last day), YoY
-- Sales whose store key finds no store are the ghost store (blank state); the quarter filter drops the ghost date.
WITH a AS (
  SELECT s.s_state, d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk LEFT JOIN store s ON s.s_store_sk = ss.ss_store_sk
  GROUP BY ALL
), sel AS (SELECT d_date AS dt FROM date_dim WHERE d_quarter_name IN ('2025Q4', '2026Q4')),
ly AS (
  SELECT (dt - INTERVAL 1 YEAR)::DATE AS ly FROM sel
  UNION SELECT last_day((dt - INTERVAL 1 YEAR)::DATE) FROM sel WHERE dt = last_day(dt)
), cur AS (SELECT a.s_state, a.rev FROM a JOIN sel USING (dt)),
prev AS (SELECT a.s_state, a.rev FROM a JOIN ly ON ly.ly = a.dt AND ly.ly IN (SELECT d_date FROM date_dim)),
u AS (SELECT s_state, rev, NULL::DECIMAL(38, 4) AS lrev FROM cur UNION ALL SELECT s_state, NULL, rev FROM prev),
t AS (
  SELECT CASE WHEN GROUPING(s_state) = 0 THEN s_state END AS s_state, GROUPING(s_state) = 1 AS rt,
    SUM(rev) AS rev, SUM(lrev) AS lrev
  FROM u GROUP BY ROLLUP (s_state)
)
SELECT s_state, rt, rev, lrev, (COALESCE(rev, 0) - lrev) / NULLIF(lrev, 0) AS yoy FROM t
WHERE rev IS NOT NULL OR lrev IS NOT NULL
ORDER BY rt DESC, s_state NULLS FIRST

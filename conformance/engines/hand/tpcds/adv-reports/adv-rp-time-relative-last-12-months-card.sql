-- dates 2025-12-01 to 2026-11-30: revenue, revenue a year back, YoY, YTD to the last date
WITH r AS (
  SELECT d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), sel AS (SELECT d_date AS dt FROM date_dim WHERE d_date >= DATE '2025-12-01' AND d_date < DATE '2026-12-01'),
ly AS (
  SELECT (dt - INTERVAL 1 YEAR)::DATE AS ly FROM sel
  UNION SELECT last_day((dt - INTERVAL 1 YEAR)::DATE) FROM sel WHERE dt = last_day(dt)
), t AS (
  SELECT (SELECT SUM(rev) FROM r JOIN sel USING (dt)) AS rev,
    (SELECT SUM(rev) FROM r JOIN ly ON ly.ly = r.dt) AS lrev,
    (SELECT SUM(rev) FROM r WHERE r.dt BETWEEN (SELECT date_trunc('year', MAX(dt))::DATE FROM sel) AND (SELECT MAX(dt) FROM sel)) AS ytd
)
SELECT rev, lrev, (COALESCE(rev, 0) - lrev) / NULLIF(lrev, 0) AS yoy, ytd FROM t
WHERE rev IS NOT NULL OR lrev IS NOT NULL OR ytd IS NOT NULL

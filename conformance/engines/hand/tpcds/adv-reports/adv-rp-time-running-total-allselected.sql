-- 2025-2026 by year and month: revenue, and revenue over every date up to the month's last date (a filter on the
-- date table's date column clears the date table's other filters, the years too)
WITH r AS (
  SELECT d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), g AS (
  SELECT d_year, d_moy, list(d_date) AS dts, MAX(d_date) AS last_dt FROM date_dim WHERE d_year IN (2025, 2026) GROUP BY ALL
), t AS (
  SELECT g.d_year, g.d_moy,
    (SELECT SUM(rev) FROM r WHERE list_contains(g.dts, r.dt)) AS rev,
    (SELECT SUM(rev) FROM r WHERE r.dt <= g.last_dt) AS run
  FROM g
)
SELECT * FROM t WHERE rev IS NOT NULL OR run IS NOT NULL ORDER BY d_year, d_moy

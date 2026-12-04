-- 2025 Q4 by month and day: revenue, YTD from January 1 of the cell's date's year to it
WITH r AS (
  SELECT d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), g AS (
  SELECT d_moy, d_dom, MAX(d_date) AS last_dt FROM date_dim WHERE d_year = 2025 AND d_qoy = 4 GROUP BY ALL
), t AS (
  SELECT g.d_moy, g.d_dom,
    (SELECT SUM(r.rev) FROM date_dim d JOIN r ON r.dt = d.d_date WHERE d.d_year = 2025 AND d.d_qoy = 4 AND d.d_moy = g.d_moy AND d.d_dom = g.d_dom) AS rev,
    (SELECT SUM(r.rev) FROM r WHERE r.dt BETWEEN date_trunc('year', g.last_dt)::DATE AND g.last_dt) AS ytd
  FROM g
)
SELECT * FROM t WHERE rev IS NOT NULL OR ytd IS NOT NULL
ORDER BY d_moy, d_dom

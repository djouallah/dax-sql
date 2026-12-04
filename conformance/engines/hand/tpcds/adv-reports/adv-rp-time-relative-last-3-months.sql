-- dates 2026-08-01 to 2026-10-31: revenue per date and YTD to that date
WITH r AS (
  SELECT d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), t AS (
  SELECT d.d_date, (SELECT SUM(rev) FROM r WHERE r.dt = d.d_date) AS rev,
    (SELECT SUM(rev) FROM r WHERE r.dt BETWEEN date_trunc('year', d.d_date)::DATE AND d.d_date) AS ytd
  FROM (SELECT DISTINCT d_date FROM date_dim WHERE d_date >= DATE '2026-08-01' AND d_date < DATE '2026-11-01') d
)
SELECT * FROM t WHERE rev IS NOT NULL OR ytd IS NOT NULL ORDER BY d_date

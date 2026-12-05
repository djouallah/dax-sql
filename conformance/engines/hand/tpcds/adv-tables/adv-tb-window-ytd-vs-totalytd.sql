-- Year x month: revenue, running revenue from January within the year (both WINDOW and TOTALYTD).
-- The ghost date (store sales with no date row): its revenue only; it is not among ALLSELECTED's
-- years and months, and TOTALYTD has no dates there.
WITH ym AS (SELECT DISTINCT d_year, d_moy FROM date_dim),
m AS (SELECT d.d_year, d.d_moy, sum(ss.ss_ext_sales_price) AS r
  FROM store_sales ss JOIN date_dim d ON ss.ss_sold_date_sk = d.d_date_sk_1 GROUP BY ALL),
o AS (
  SELECT ym.d_year, ym.d_moy, m.r,
    sum(m.r) OVER (PARTITION BY ym.d_year ORDER BY ym.d_moy ROWS UNBOUNDED PRECEDING) AS win
  FROM ym LEFT JOIN m ON m.d_year = ym.d_year AND m.d_moy = ym.d_moy),
g AS (
  SELECT NULL::BIGINT AS d_year, NULL::BIGINT AS d_moy, sum(ss.ss_ext_sales_price) AS r, NULL AS win
  FROM store_sales ss WHERE NOT EXISTS (SELECT 1 FROM date_dim d WHERE d.d_date_sk_1 = ss.ss_sold_date_sk))
SELECT d_year, d_moy, r, win, win AS ytd FROM o
WHERE r IS NOT NULL OR win IS NOT NULL
UNION ALL SELECT d_year, d_moy, r, win, win FROM g WHERE r IS NOT NULL
ORDER BY d_year NULLS FIRST, d_moy NULLS FIRST

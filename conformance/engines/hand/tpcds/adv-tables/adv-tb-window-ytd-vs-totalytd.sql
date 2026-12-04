-- Year x month: revenue, running revenue from January within the year (both WINDOW and TOTALYTD).
WITH ym AS (SELECT DISTINCT d_year, d_moy FROM date_dim),
m AS (SELECT d.d_year, d.d_moy, sum(ss.ss_ext_sales_price) AS r
  FROM store_sales ss JOIN date_dim d ON ss.ss_sold_date_sk = d.d_date_sk_1 GROUP BY ALL),
o AS (
  SELECT ym.d_year, ym.d_moy, m.r,
    sum(m.r) OVER (PARTITION BY ym.d_year ORDER BY ym.d_moy ROWS UNBOUNDED PRECEDING) AS win
  FROM ym LEFT JOIN m ON m.d_year = ym.d_year AND m.d_moy = ym.d_moy)
SELECT d_year, d_moy, r, win, win AS ytd FROM o
WHERE r IS NOT NULL OR win IS NOT NULL
ORDER BY d_year, d_moy

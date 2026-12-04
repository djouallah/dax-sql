-- 2025 by quarter: revenue on weekend days (d_dow 0, 6) and on the other days
WITH t AS (
  SELECT d.d_qoy,
    SUM(ss.ss_ext_sales_price) FILTER (WHERE d.d_dow IN (0, 6)) AS we,
    SUM(ss.ss_ext_sales_price) FILTER (WHERE d.d_dow NOT IN (0, 6)) AS wd
  FROM date_dim d LEFT JOIN store_sales ss ON ss.ss_sold_date_sk = d.d_date_sk_1
  WHERE d.d_year = 2025 GROUP BY d.d_qoy
)
SELECT * FROM t WHERE we IS NOT NULL OR wd IS NOT NULL ORDER BY d_qoy

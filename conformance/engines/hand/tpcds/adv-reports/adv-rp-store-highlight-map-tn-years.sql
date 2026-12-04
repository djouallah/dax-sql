-- Revenue by year, and the TN stores' part of it.
WITH a AS (SELECT d_year, sum(ss_ext_sales_price) AS rev FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 GROUP BY d_year),
t AS (SELECT d_year, sum(ss_ext_sales_price) AS rev FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
      JOIN store ON ss_store_sk = s_store_sk WHERE s_state = 'TN' GROUP BY d_year)
SELECT a.d_year, a.rev, t.rev FROM a LEFT JOIN t ON t.d_year = a.d_year
WHERE a.rev IS NOT NULL
ORDER BY a.d_year

-- By year: customers whose yearly store revenue is under 300, 300 to 1000, 1000 and over; distinct customers.
WITH pc AS (SELECT d_year, ss_customer_sk, sum(ss_ext_sales_price) AS rev FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 GROUP BY ALL),
x AS (SELECT d_year,
  nullif(count(*) FILTER (WHERE coalesce(rev, 0) < 300), 0) AS lo,
  nullif(count(*) FILTER (WHERE coalesce(rev, 0) >= 300 AND coalesce(rev, 0) < 1000), 0) AS mid,
  nullif(count(*) FILTER (WHERE coalesce(rev, 0) >= 1000), 0) AS hi,
  nullif(count(DISTINCT ss_customer_sk), 0) AS dc FROM pc GROUP BY ALL)
SELECT * FROM x WHERE coalesce(lo, mid, hi, dc) IS NOT NULL ORDER BY d_year

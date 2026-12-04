-- Per (year, quarter): store revenue of the quarter's last date with revenue (twice), and of the
-- quarter's last date; a row unless all are blank.
WITH q AS (SELECT d_year, d_qoy, max(d_date) AS last_d FROM date_dim GROUP BY d_year, d_qoy),
dr AS (SELECT d_year, d_qoy, d_date, sum(ss_ext_sales_price) AS rev FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 GROUP BY ALL),
r AS (
  SELECT q.d_year, q.d_qoy,
    (SELECT arg_max(rev, d_date) FROM dr WHERE dr.d_year = q.d_year AND dr.d_qoy = q.d_qoy AND rev IS NOT NULL) AS last_day,
    (SELECT rev FROM dr WHERE dr.d_year = q.d_year AND dr.d_qoy = q.d_qoy AND dr.d_date = q.last_d) AS last_date
  FROM q)
SELECT d_year, d_qoy, last_day, last_day, last_date FROM r
WHERE coalesce(last_day, last_date) IS NOT NULL
ORDER BY d_year, d_qoy

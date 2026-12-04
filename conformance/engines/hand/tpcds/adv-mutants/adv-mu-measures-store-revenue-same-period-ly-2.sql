-- each year's weekend dates, shifted a year back (the marked date table's filter on its date replaces the weekday filter)
WITH a AS (
  SELECT d.d_date AS dt, SUM(ss.ss_ext_sales_price) AS rev
  FROM store_sales ss JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk GROUP BY ALL
), q AS (SELECT d_year, d_date AS dt, (d_date - INTERVAL 1 YEAR)::DATE AS ly FROM date_dim WHERE d_dow IN (0, 6)),
qly AS (SELECT d_year, ly FROM q UNION SELECT d_year, last_day(ly) FROM q WHERE dt = last_day(dt)),
y AS (SELECT DISTINCT d_year FROM date_dim)
SELECT * FROM (
SELECT y.d_year,
  (SELECT SUM(a.rev) FROM qly JOIN a ON a.dt = qly.ly WHERE qly.d_year = y.d_year) AS ly,
  (SELECT SUM(a.rev) FROM q JOIN a ON a.dt = q.dt WHERE q.d_year = y.d_year) AS rev
FROM y) t
WHERE ly IS NOT NULL OR rev IS NOT NULL
ORDER BY d_year

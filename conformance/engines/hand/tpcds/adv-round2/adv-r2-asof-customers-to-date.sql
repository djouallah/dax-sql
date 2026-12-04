-- Each (year, quarter) of date_dim: distinct store customers on all dates up to the quarter's last
-- date, and in the quarter itself; a row unless both are blank.
WITH q AS (SELECT d_year, d_qoy, max(d_date) AS mx FROM date_dim GROUP BY d_year, d_qoy),
r AS (
  SELECT q.d_year, q.d_qoy,
    (SELECT nullif(count(DISTINCT s.ss_customer_sk), 0) FROM store_sales s JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk_1
      WHERE d.d_date <= q.mx) AS to_date,
    (SELECT nullif(count(DISTINCT s.ss_customer_sk), 0) FROM store_sales s JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk_1
      WHERE d.d_year = q.d_year AND d.d_qoy = q.d_qoy) AS quarter
  FROM q)
SELECT d_year, d_qoy, to_date, quarter FROM r
WHERE to_date IS NOT NULL OR quarter IS NOT NULL
ORDER BY d_year, d_qoy

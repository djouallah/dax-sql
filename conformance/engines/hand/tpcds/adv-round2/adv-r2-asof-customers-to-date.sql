-- Each (year, quarter) of date_dim: distinct store customers (a blank customer counts) on all dates up to the
-- quarter's last date, and in the quarter itself; a row unless both are blank.
-- Sales whose date key finds no date are the ghost quarter (blank year and quarter): its MAX date is blank, so no
-- date passes the to-date filter (blank), and the dated filter drops the ghost's own sales from every to-date count.
WITH f AS (
  SELECT d.d_year, d.d_qoy, d.d_date, s.ss_customer_sk FROM store_sales s LEFT JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk_1
), q AS (
  SELECT d_year, d_qoy, max(d_date) AS mx FROM date_dim GROUP BY d_year, d_qoy
  UNION ALL SELECT DISTINCT NULL, NULL, NULL::DATE FROM f WHERE d_date IS NULL
), r AS (
  SELECT q.d_year, q.d_qoy,
    (SELECT count(DISTINCT f.ss_customer_sk) + max(CASE WHEN f.ss_customer_sk IS NULL THEN 1 ELSE 0 END)
      FROM f WHERE f.d_date <= q.mx) AS to_date,
    (SELECT count(DISTINCT f.ss_customer_sk) + max(CASE WHEN f.ss_customer_sk IS NULL THEN 1 ELSE 0 END)
      FROM f WHERE f.d_year IS NOT DISTINCT FROM q.d_year AND f.d_qoy IS NOT DISTINCT FROM q.d_qoy) AS quarter
  FROM q)
SELECT d_year, d_qoy, to_date, quarter FROM r
WHERE to_date IS NOT NULL OR quarter IS NOT NULL
ORDER BY d_year NULLS FIRST, d_qoy NULLS FIRST

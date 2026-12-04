-- Per (year, quarter): the quarter's store customers whose first purchase key over all dates is on or
-- after the quarter's first date key, and its distinct customers; a row unless both are blank.
WITH q AS (SELECT d_year, d_qoy, min(d_date_sk_1) AS first_key FROM date_dim GROUP BY d_year, d_qoy),
firsts AS (SELECT ss_customer_sk, min(ss_sold_date_sk) AS f FROM store_sales GROUP BY ss_customer_sk),
qc AS (SELECT DISTINCT d_year, d_qoy, ss_customer_sk FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
r AS (
  SELECT q.d_year, q.d_qoy,
    (SELECT nullif(count(*), 0) FROM qc JOIN firsts USING (ss_customer_sk)
      WHERE qc.d_year = q.d_year AND qc.d_qoy = q.d_qoy AND coalesce(firsts.f, 0) >= q.first_key) AS new_c,
    (SELECT nullif(count(ss_customer_sk), 0) FROM qc WHERE qc.d_year = q.d_year AND qc.d_qoy = q.d_qoy) AS cust
  FROM q)
SELECT d_year, d_qoy, new_c, cust FROM r
WHERE new_c IS NOT NULL OR cust IS NOT NULL
ORDER BY d_year, d_qoy

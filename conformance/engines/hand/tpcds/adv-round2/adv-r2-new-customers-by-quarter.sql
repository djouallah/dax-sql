-- Per (year, quarter): the quarter's store customers (a blank customer is one) whose first purchase key over all
-- dates is on or after the quarter's first date key, and its distinct customers; a row unless both are blank.
-- Sales whose date key finds no date are the ghost quarter (blank year and quarter): its first date key is blank,
-- and every first purchase key (even a blank one) is on or after a blank.
WITH f AS (
  SELECT d.d_year, d.d_qoy, s.ss_customer_sk FROM store_sales s LEFT JOIN date_dim d ON s.ss_sold_date_sk = d.d_date_sk_1
), q AS (
  SELECT d_year, d_qoy, min(d_date_sk_1) AS first_key FROM date_dim GROUP BY d_year, d_qoy
  UNION ALL SELECT DISTINCT NULL, NULL, NULL FROM f WHERE d_year IS NULL AND d_qoy IS NULL
),
firsts AS (SELECT ss_customer_sk, min(ss_sold_date_sk) AS f FROM store_sales GROUP BY ss_customer_sk),
qc AS (SELECT DISTINCT d_year, d_qoy, ss_customer_sk FROM f),
r AS (
  SELECT q.d_year, q.d_qoy,
    (SELECT nullif(count(*), 0) FROM qc JOIN firsts ON firsts.ss_customer_sk IS NOT DISTINCT FROM qc.ss_customer_sk
      WHERE qc.d_year IS NOT DISTINCT FROM q.d_year AND qc.d_qoy IS NOT DISTINCT FROM q.d_qoy
        AND (q.first_key IS NULL OR coalesce(firsts.f, 0) >= q.first_key)) AS new_c,
    (SELECT nullif(count(*), 0) FROM qc WHERE qc.d_year IS NOT DISTINCT FROM q.d_year AND qc.d_qoy IS NOT DISTINCT FROM q.d_qoy) AS cust
  FROM q)
SELECT d_year, d_qoy, new_c, cust FROM r
WHERE new_c IS NOT NULL OR cust IS NOT NULL
ORDER BY d_year NULLS FIRST, d_qoy NULLS FIRST

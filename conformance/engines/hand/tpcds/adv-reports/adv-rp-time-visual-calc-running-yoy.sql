-- year > quarter with subtotals: revenue, its running sum reset at each year (a year's row its own), the
-- previous row's revenue at the same level
-- Sales whose date key finds no date are the ghost date (blank year and quarter), first in the order.
WITH f AS (
  SELECT d.d_year, d.d_qoy, ss.ss_ext_sales_price AS rev FROM store_sales ss LEFT JOIN date_dim d ON d.d_date_sk_1 = ss.ss_sold_date_sk
), c AS (
  SELECT * FROM (
    SELECT CASE WHEN GROUPING(d_year) = 0 THEN d_year END AS yr, GROUPING(d_year) = 1 AS ty,
      CASE WHEN GROUPING(d_qoy) = 0 THEN d_qoy END AS qoy, GROUPING(d_qoy) = 1 AS tq, SUM(rev) AS rev
    FROM f GROUP BY ROLLUP (d_year, d_qoy)
  ) WHERE rev IS NOT NULL
)
SELECT running, prev, yr, ty, qoy, tq, rev, dens FROM (SELECT yr, ty, qoy, tq, rev,
  SUM(rev) OVER (PARTITION BY ty, tq, yr ORDER BY yr NULLS FIRST, qoy NULLS FIRST) AS running,
  LAG(rev) OVER (PARTITION BY ty, tq ORDER BY yr NULLS FIRST, qoy NULLS FIRST) AS prev,
  false AS dens
FROM c)
ORDER BY ty DESC, yr NULLS FIRST, tq DESC, qoy NULLS FIRST

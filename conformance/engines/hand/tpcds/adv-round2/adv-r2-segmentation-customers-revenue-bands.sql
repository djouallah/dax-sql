-- Bands x year: the year's store customers whose year revenue is in [Lo, Hi); a row unless blank.
WITH bands(band, lo, hi) AS (VALUES ('Low', -1000000::DOUBLE, 500::DOUBLE), ('Mid', 500, 2000), ('High', 2000, 1000000000)),
years AS (SELECT DISTINCT d_year FROM date_dim),
cr AS (SELECT d_year, ss_customer_sk, sum(ss_ext_sales_price) AS r FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1 GROUP BY ALL),
r AS (
  SELECT b.band, y.d_year,
    (SELECT nullif(count(*), 0) FROM cr WHERE cr.d_year = y.d_year AND coalesce(cr.r, 0)::DOUBLE >= b.lo AND coalesce(cr.r, 0)::DOUBLE < b.hi) AS n
  FROM bands b, years y)
SELECT band, d_year, n FROM r WHERE n IS NOT NULL
ORDER BY band, d_year

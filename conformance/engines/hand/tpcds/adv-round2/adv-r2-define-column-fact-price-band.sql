-- A price band computed on each store sale; band x year: revenue, and the year's High band revenue
-- over the year's revenue of every band (the same for each band of a year); a row unless both blank.
-- Sales whose date key finds no date are the ghost year (blank), with its own revenue and share.
WITH s AS (
  SELECT ss_ext_sales_price AS p, d_year,
    CASE WHEN coalesce(ss_list_price, 0) >= 100 THEN 'High' WHEN coalesce(ss_list_price, 0) >= 30 THEN 'Mid' ELSE 'Low' END AS band
  FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
bands AS (SELECT DISTINCT CASE WHEN coalesce(ss_list_price, 0) >= 100 THEN 'High' WHEN coalesce(ss_list_price, 0) >= 30 THEN 'Mid' ELSE 'Low' END AS band FROM store_sales),
years AS (SELECT DISTINCT d_year FROM date_dim UNION SELECT NULL),
yr AS (SELECT d_year, sum(p) AS tot, sum(CASE WHEN band = 'High' THEN p END) AS hi FROM s GROUP BY d_year),
r AS (
  SELECT b.band, y.d_year,
    (SELECT sum(p) FROM s WHERE s.band = b.band AND s.d_year IS NOT DISTINCT FROM y.d_year) AS rev,
    (SELECT CASE WHEN coalesce(tot, 0) = 0 THEN NULL ELSE coalesce(hi, 0)::DOUBLE / tot::DOUBLE END FROM yr WHERE yr.d_year IS NOT DISTINCT FROM y.d_year) AS share
  FROM bands b, years y)
SELECT band, d_year, rev, share FROM r
WHERE rev IS NOT NULL OR share IS NOT NULL
ORDER BY band, d_year NULLS FIRST

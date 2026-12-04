-- Per year: store item keys also sold by catalog that year (count), store-only item keys (count),
-- and store revenue of the items in both; a row unless all three are blank.
WITH y AS (SELECT DISTINCT d_year FROM date_dim),
si AS (SELECT DISTINCT d_year, ss_item_sk AS k FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
ci AS (SELECT DISTINCT d_year, cs_item_sk AS k FROM catalog_sales JOIN date_dim ON cs_sold_date_sk = d_date_sk_1),
both_ AS (SELECT si.d_year, si.k FROM si WHERE EXISTS (SELECT 1 FROM ci WHERE ci.d_year = si.d_year AND ci.k IS NOT DISTINCT FROM si.k)),
r AS (
  SELECT y.d_year,
    (SELECT nullif(count(*), 0) FROM both_ b WHERE b.d_year = y.d_year) AS both_n,
    (SELECT nullif(count(*), 0) FROM si WHERE si.d_year = y.d_year
       AND NOT EXISTS (SELECT 1 FROM ci WHERE ci.d_year = si.d_year AND ci.k IS NOT DISTINCT FROM si.k)) AS store_only,
    (SELECT sum(ss_ext_sales_price) FROM store_sales JOIN date_dim ON ss_sold_date_sk = d_date_sk_1
      WHERE d_year = y.d_year AND ss_item_sk IN (SELECT k FROM both_ b WHERE b.d_year = y.d_year)) AS both_rev
  FROM y)
SELECT d_year, both_n, store_only, both_rev FROM r
WHERE coalesce(both_n, store_only, both_rev) IS NOT NULL
ORDER BY d_year

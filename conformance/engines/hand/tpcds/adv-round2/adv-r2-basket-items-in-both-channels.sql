-- Per year: store item keys also sold by catalog that year (count), store-only item keys (count),
-- and store revenue of the items in both; a row unless all three are blank.
-- Sales whose date key finds no date are the ghost year (blank), with both facts' ghost rows.
WITH y AS (SELECT DISTINCT d_year FROM date_dim UNION SELECT NULL),
sf AS (SELECT d_year, ss_item_sk, ss_ext_sales_price FROM store_sales LEFT JOIN date_dim ON ss_sold_date_sk = d_date_sk_1),
si AS (SELECT DISTINCT d_year, ss_item_sk AS k FROM sf),
ci AS (SELECT DISTINCT d_year, cs_item_sk AS k FROM catalog_sales LEFT JOIN date_dim ON cs_sold_date_sk = d_date_sk_1),
both_ AS (SELECT si.d_year, si.k FROM si WHERE EXISTS (SELECT 1 FROM ci WHERE ci.d_year IS NOT DISTINCT FROM si.d_year AND ci.k IS NOT DISTINCT FROM si.k)),
r AS (
  SELECT y.d_year,
    (SELECT nullif(count(*), 0) FROM both_ b WHERE b.d_year IS NOT DISTINCT FROM y.d_year) AS both_n,
    (SELECT nullif(count(*), 0) FROM si WHERE si.d_year IS NOT DISTINCT FROM y.d_year
       AND NOT EXISTS (SELECT 1 FROM ci WHERE ci.d_year IS NOT DISTINCT FROM si.d_year AND ci.k IS NOT DISTINCT FROM si.k)) AS store_only,
    (SELECT sum(ss_ext_sales_price) FROM sf
      WHERE sf.d_year IS NOT DISTINCT FROM y.d_year
        AND EXISTS (SELECT 1 FROM both_ b WHERE b.d_year IS NOT DISTINCT FROM y.d_year AND b.k IS NOT DISTINCT FROM sf.ss_item_sk)) AS both_rev
  FROM y)
SELECT d_year, both_n, store_only, both_rev FROM r
WHERE coalesce(both_n, store_only, both_rev) IS NOT NULL
ORDER BY d_year NULLS FIRST

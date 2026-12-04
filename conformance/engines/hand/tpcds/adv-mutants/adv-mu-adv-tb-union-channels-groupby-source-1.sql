WITH u AS (
  SELECT ss_promo_sk AS promo, ss_quantity AS qty, 'store' AS src FROM store_sales
  UNION ALL SELECT cs_promo_sk, cs_quantity, 'catalog' FROM catalog_sales
)
SELECT src, promo, COUNT(qty) AS n, SUM(qty) AS q FROM u GROUP BY ALL ORDER BY src, promo NULLS FIRST

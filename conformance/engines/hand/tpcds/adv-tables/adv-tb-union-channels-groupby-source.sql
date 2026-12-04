-- Per channel: count of non-blank item keys and the largest.
SELECT src, nullif(count(item), 0) AS n, max(item) AS maxItem FROM (
  SELECT ss_item_sk AS item, 'store' AS src FROM store_sales
  UNION ALL SELECT cs_item_sk, 'catalog' FROM catalog_sales)
GROUP BY src ORDER BY src

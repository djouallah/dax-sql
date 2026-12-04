-- Categories with store or catalog revenue; blank revenue sorts last descending.
WITH s AS (SELECT i_category, sum(ss_ext_sales_price) AS rev FROM store_sales JOIN item ON ss_item_sk = i_item_sk GROUP BY i_category),
c AS (SELECT i_category, sum(cs_ext_sales_price) AS rev FROM catalog_sales JOIN item ON cs_item_sk = i_item_sk GROUP BY i_category),
k AS (SELECT DISTINCT i_category FROM item)
SELECT k.i_category, s.rev, c.rev
FROM k LEFT JOIN s ON k.i_category IS NOT DISTINCT FROM s.i_category LEFT JOIN c ON k.i_category IS NOT DISTINCT FROM c.i_category
WHERE s.rev IS NOT NULL OR c.rev IS NOT NULL
ORDER BY s.rev DESC NULLS LAST, lower(k.i_category) NULLS FIRST

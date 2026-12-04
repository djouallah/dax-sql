-- Items of colors blue/olive/plum and sizes small/large: store and catalog revenue by (brand, color, size), and the total.
WITH k AS (SELECT * FROM item WHERE i_color IN ('blue', 'olive', 'plum') AND i_size IN ('small', 'large')),
s AS (SELECT i_brand, i_color, i_size, grouping(i_brand) = 1 AS gt, sum(ss_ext_sales_price) AS rev
      FROM store_sales JOIN k ON ss_item_sk = i_item_sk GROUP BY GROUPING SETS ((i_brand, i_color, i_size), ())),
c AS (SELECT i_brand, i_color, i_size, grouping(i_brand) = 1 AS gt, sum(cs_ext_sales_price) AS rev
      FROM catalog_sales JOIN k ON cs_item_sk = i_item_sk GROUP BY GROUPING SETS ((i_brand, i_color, i_size), ())),
core AS (
  SELECT coalesce(s.i_brand, c.i_brand) AS b, coalesce(s.i_color, c.i_color) AS co, coalesce(s.i_size, c.i_size) AS sz,
         coalesce(s.gt, c.gt) AS gt, s.rev AS srev, c.rev AS crev
  FROM s FULL JOIN c ON s.gt = c.gt AND s.i_brand IS NOT DISTINCT FROM c.i_brand
    AND s.i_color IS NOT DISTINCT FROM c.i_color AND s.i_size IS NOT DISTINCT FROM c.i_size)
SELECT b, co, sz, gt, srev, crev FROM core
WHERE srev IS NOT NULL OR crev IS NOT NULL
ORDER BY gt DESC, lower(b) NULLS FIRST, lower(co) NULLS FIRST, lower(sz) NULLS FIRST

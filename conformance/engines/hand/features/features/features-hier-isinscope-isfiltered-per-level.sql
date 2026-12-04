-- Category > Product under a Subcategory filter (Mountain, Headwear): a grouped level is in scope and
-- filtered; Subcategory is filtered at every level; every column is cross-filtered by the others
WITH f AS (
  SELECT p.Category, p.Product, s.Amount
  FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE p.Subcategory IN ('Mountain', 'Headwear')
)
SELECT Category, Product, grouping(Category) = 1 AS t0, grouping(Product) = 1 AS t1, SUM(Amount) AS sales,
  CASE WHEN grouping(Category) = 0 THEN 'SFX' ELSE '--X' END || '|-FX|' ||
  CASE WHEN grouping(Product) = 0 THEN 'SFX' ELSE '--X' END AS flags
FROM f
GROUP BY ROLLUP (Category, Product)
ORDER BY t0 DESC, Category IS NOT NULL, lower(Category), t1 DESC, Product IS NOT NULL, lower(Product)

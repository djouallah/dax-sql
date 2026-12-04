-- Owner ('*' stores) filters Sales; every product (and the blank row of Product) answers as Level
-- is never blank; a subcategory's share of its category, a category's of the total
WITH st AS (SELECT StoreKey FROM Store WHERE "Owner UPN" = '*'),
p AS (SELECT ProductKey, Category, Subcategory FROM Product UNION ALL SELECT NULL, NULL, NULL),
f AS (SELECT p.Category, p.Subcategory, x.amt FROM p LEFT JOIN (SELECT ProductKey, SUM(Amount) AS amt FROM Sales JOIN st USING (StoreKey) GROUP BY ALL) x USING (ProductKey)),
g AS (SELECT Category, Subcategory, grouping(Category) = 1 AS tc, grouping(Subcategory) = 1 AS ts, SUM(amt) AS sales FROM f GROUP BY ROLLUP (Category, Subcategory)),
c AS (SELECT Category, sales AS csales FROM g WHERE ts AND NOT tc),
t AS (SELECT sales AS tot FROM g WHERE tc)
SELECT g.Category, g.Subcategory, g.tc, g.ts, g.sales,
  CASE WHEN g.tc THEN 'Total' WHEN g.ts THEN 'Category' ELSE 'Subcategory' END AS level,
  CASE WHEN g.tc THEN 1 WHEN g.ts THEN g.sales / NULLIF(t.tot, 0) ELSE g.sales / NULLIF(c.csales, 0) END AS share
FROM g CROSS JOIN t LEFT JOIN c ON c.Category IS NOT DISTINCT FROM g.Category
ORDER BY g.tc DESC, g.Category IS NOT NULL, lower(g.Category), g.ts DESC, g.Subcategory IS NOT NULL, lower(g.Subcategory)

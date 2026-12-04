-- Category filter Bikes, Clothing; Level is never blank so every subcategory of the two answers;
-- a subcategory's parent is its category, a category's parent the total of every category
-- (REMOVEFILTERS of Category drops the filter too)
WITH p AS (SELECT * FROM Product WHERE lower(Category) IN ('bikes', 'clothing')),
f AS (SELECT p.Category, p.Subcategory, s.Amount FROM p LEFT JOIN Sales s USING (ProductKey)),
g AS (SELECT Category, Subcategory, grouping(Category) = 1 AS tc, grouping(Subcategory) = 1 AS ts, SUM(Amount) AS sales
      FROM f GROUP BY ROLLUP (Category, Subcategory)),
c AS (SELECT Category, sales AS csales FROM g WHERE ts AND NOT tc),
a AS (SELECT SUM(Amount) AS alls FROM Sales)
SELECT g.Category, g.Subcategory, g.tc, g.ts, g.sales,
  CASE WHEN g.tc THEN 'Total' WHEN g.ts THEN 'Category' ELSE 'Subcategory' END AS level,
  CASE WHEN g.tc THEN 1 WHEN g.ts THEN g.sales / NULLIF(a.alls, 0) ELSE g.sales / NULLIF(c.csales, 0) END AS share
FROM g CROSS JOIN a LEFT JOIN c ON c.Category IS NOT DISTINCT FROM g.Category
ORDER BY g.tc DESC, g.Category IS NOT NULL, lower(g.Category), g.ts DESC, g.Subcategory IS NOT NULL, lower(g.Subcategory)

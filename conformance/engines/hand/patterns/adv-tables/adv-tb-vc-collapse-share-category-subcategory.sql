-- 2023's sales per category and subcategory, each category, and in all; each row's share of its
-- parent level (the total's of itself).
WITH g AS (
  SELECT c.Category AS cat, grouping(c.Category) = 1 AS t1, sc.Subcategory AS sub, grouping(sc.Subcategory) = 1 AS t2,
    sum(sa.Quantity * sa."Net Price") AS s
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2023 GROUP BY ROLLUP (c.Category, sc.Subcategory))
SELECT g.s / NULLIF(CASE WHEN NOT g.t2 THEN (SELECT x.s FROM g x WHERE x.cat = g.cat AND NOT x.t1 AND x.t2)
                         ELSE (SELECT x.s FROM g x WHERE x.t1) END, 0),
  g.cat, g.t1, g.sub, g.t2, g.s, false
FROM g
ORDER BY g.t1, g.cat COLLATE en_us NULLS FIRST, g.t2, g.sub COLLATE en_us NULLS FIRST

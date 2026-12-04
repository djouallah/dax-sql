-- ALL(Category) keeps the subcategory filter: the subcategory's sales. ALL(Subcategory) removes the
-- category filter too: the grand total.
WITH s AS (
  SELECT c.Category AS cat, sc.Subcategory AS sub, sa.Quantity * sa."Net Price" AS amt
  FROM Sales sa JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey),
g AS (SELECT cat, sub, sum(amt) AS a FROM s GROUP BY cat, sub),
bysub AS (SELECT sub, sum(amt) AS a FROM s GROUP BY sub)
SELECT g.cat, g.sub, g.a, b.a, (SELECT sum(amt) FROM s)
FROM g JOIN bysub b ON b.sub = g.sub
ORDER BY g.cat, g.sub

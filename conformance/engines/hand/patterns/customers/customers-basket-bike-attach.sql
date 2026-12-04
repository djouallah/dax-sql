-- Per subcategory: its orders, those of them that also hold a Bikes line, and the ratio.
WITH lines AS (
  SELECT s."Order Number" AS o, sc.Subcategory, cat.Category
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey),
bike AS (SELECT DISTINCT o FROM lines WHERE Category = 'Bikes'),
r AS (
  SELECT Subcategory, count(DISTINCT o) AS orders,
         nullif(count(DISTINCT o) FILTER (WHERE o IN (SELECT o FROM bike)), 0) AS wb
  FROM lines GROUP BY Subcategory)
SELECT Subcategory, orders, wb, wb / orders FROM r ORDER BY Subcategory

-- Subcategories of Accessories, and Road Bikes of Bikes: per subcategory (and a total) sales and
-- distinct orders.
WITH f AS (
  SELECT sc.Subcategory AS sub, s."Order Number" AS o, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Accessories' OR (c.Category = 'Bikes' AND sc.Subcategory = 'Road Bikes')
)
SELECT sub, grouping(sub) = 1 AS rt, SUM(amt), COUNT(DISTINCT o) FROM f GROUP BY ROLLUP (sub)
ORDER BY rt DESC, sub

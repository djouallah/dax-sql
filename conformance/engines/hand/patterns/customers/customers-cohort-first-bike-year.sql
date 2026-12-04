-- Customers grouped by the year of their first Bikes purchase.
WITH f AS (
  SELECT s.CustomerKey, year(min(s."Order Date")) AS y
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  WHERE cat.Category = 'Bikes' GROUP BY s.CustomerKey)
SELECT y, count(*) FROM f GROUP BY y ORDER BY y

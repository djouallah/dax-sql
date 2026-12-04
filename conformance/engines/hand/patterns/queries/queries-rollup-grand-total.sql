-- 2024 sales and orders by category, and the grand total first.
WITH s AS (
  SELECT c.Category, s.Quantity * s."Net Price" AS amt, s."Order Number" AS o
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2024)
SELECT Category, false, sum(amt), count(DISTINCT o) FROM s GROUP BY Category
UNION ALL SELECT NULL, true, sum(amt), count(DISTINCT o) FROM s
ORDER BY 2 DESC, 1

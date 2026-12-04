-- 2024 sales by category and subcategory, ranked densely by sales within the category.
WITH t AS (
  SELECT c.Category, sc.Subcategory, sum(s.Quantity * s."Net Price") AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2024 GROUP BY ALL)
SELECT Category, Subcategory, amt, dense_rank() OVER (PARTITION BY Category ORDER BY amt DESC) FROM t
ORDER BY Category, Subcategory

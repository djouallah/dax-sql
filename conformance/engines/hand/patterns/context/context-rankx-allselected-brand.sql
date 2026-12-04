-- 2024, Category x Brand: sales and the brand's rank among brands within the category.
WITH s AS (
  SELECT cat.Category, p.Brand, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  JOIN "Date" d ON d."Date" = s."Order Date" WHERE d.Year = 2024),
g AS (SELECT Category, Brand, SUM(amt) AS sales FROM s GROUP BY ALL)
SELECT Category, Brand, sales, rank() OVER (PARTITION BY Category ORDER BY sales DESC)
FROM g ORDER BY Category, Brand

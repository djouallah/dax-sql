-- 2024's sales per category and product, each product ranked (SKIP) within its category.
WITH t AS (
  SELECT c.Category, p.Product, sum(sa.Quantity * sa."Net Price") AS s
  FROM Sales sa JOIN "Date" d ON d.Date = sa."Order Date"
  JOIN Product p ON p.ProductKey = sa.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2024 GROUP BY c.Category, p.Product)
SELECT Category, Product, s, rank() OVER (PARTITION BY Category ORDER BY s DESC) AS r
FROM t ORDER BY Category COLLATE en_us, r, Product COLLATE en_us

-- 2023-2024, France and Germany: by category with a grand total: sales, margin %, share of the selected total.
WITH s AS (
  SELECT cat.Category, s.Quantity * s."Net Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category cat ON cat.CategoryKey = sc.CategoryKey
  JOIN Customer c ON c.CustomerKey = s.CustomerKey JOIN "Date" d ON d."Date" = s."Order Date"
  WHERE d.Year IN (2023, 2024) AND c.Country IN ('France', 'Germany')),
g AS (SELECT Category, grouping(Category) = 1 AS t, SUM(amt) AS sales, SUM(cost) AS cost FROM s GROUP BY ROLLUP (Category))
SELECT Category, t, sales, (sales - cost) / sales, sales / (SELECT SUM(amt) FROM s)
FROM g ORDER BY t DESC, Category

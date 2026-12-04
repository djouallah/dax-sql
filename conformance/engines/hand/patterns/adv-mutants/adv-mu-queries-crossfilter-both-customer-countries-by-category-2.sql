-- 2022 and 2023; per category: sales and, through the sales both ways, its customers' countries
-- and customers
WITH s AS (
  SELECT c.Category, k.CustomerKey, k.Country, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date"
  JOIN Customer k ON k.CustomerKey = s.CustomerKey
  JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year IN (2022, 2023)
)
SELECT Category, SUM(amt), count(DISTINCT Country), count(DISTINCT Country), count(DISTINCT CustomerKey), count(DISTINCT CustomerKey),
  string_agg(DISTINCT Country, '|' ORDER BY Country)
FROM s GROUP BY ALL ORDER BY Category

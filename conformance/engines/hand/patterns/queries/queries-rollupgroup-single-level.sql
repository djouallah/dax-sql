-- 2022 sales and customers by category and subcategory as one level, and the grand total.
WITH s AS (
  SELECT c.Category, sc.Subcategory, s.Quantity * s."Net Price" AS amt, s.CustomerKey
  FROM Sales s JOIN "Date" d ON d.Date = s."Order Date" JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE d.Year = 2022)
SELECT Category, Subcategory, false AS gt, sum(amt), count(DISTINCT CustomerKey) FROM s GROUP BY Category, Subcategory
UNION ALL SELECT NULL, NULL, true, sum(amt), count(DISTINCT CustomerKey) FROM s
ORDER BY gt DESC, Category, Subcategory

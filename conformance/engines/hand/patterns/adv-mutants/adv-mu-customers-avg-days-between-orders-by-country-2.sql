-- per category: over the category's customers with more than one order date in it, the average of
-- (last - first) days / (order dates - 1); customers with more than one order; customers
WITH s AS (
  SELECT c.Category, s.CustomerKey, s."Order Date" AS d, s."Order Number" AS o
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey JOIN Category c ON c.CategoryKey = sc.CategoryKey
),
c AS (
  SELECT Category, CustomerKey, count(DISTINCT d) AS n, count(DISTINCT o) AS orders, date_diff('day', min(d), max(d)) AS days
  FROM s GROUP BY ALL
)
SELECT Category, AVG(CASE WHEN n > 1 THEN days / (n - 1) END), NULLIF(COUNT(*) FILTER (WHERE orders > 1), 0), COUNT(*)
FROM c GROUP BY ALL ORDER BY Category

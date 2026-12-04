-- Bikes role: only sales of products of the Bikes category are visible.
WITH s AS (
  SELECT s.* FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes')
SELECT c.Country, count(DISTINCT s."Order Number"), count(DISTINCT s."Order Number"), count(DISTINCT s.CustomerKey)
FROM s LEFT JOIN Customer c ON c.CustomerKey = s.CustomerKey
GROUP BY ALL
ORDER BY c.Country NULLS FIRST

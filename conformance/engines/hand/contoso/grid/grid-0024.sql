-- b: the products the category's sales hold
SELECT p.CategoryKey, count(DISTINCT s.CustomerKey) + max(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END), count(DISTINCT p.ProductKey)
FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.CategoryKey

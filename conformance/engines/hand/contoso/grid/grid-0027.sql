SELECT c.Category, count(DISTINCT s.CustomerKey) + max(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)
FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey JOIN Category c ON p.CategoryKey = c.CategoryKey GROUP BY c.Category

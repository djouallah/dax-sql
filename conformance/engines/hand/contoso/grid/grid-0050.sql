SELECT p.Name, s.CustomerKey, count(DISTINCT s.CustomerKey) + max(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)
FROM Sales s JOIN Product p ON s.ProductKey = p.ProductKey GROUP BY p.Name, s.CustomerKey

-- Customers = DISTINCTCOUNT(CustomerKey), a blank key counting as a value
SELECT p.Brand, COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END) AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
WHERE COALESCE(s.Quantity, 0) BETWEEN -2 AND 0
GROUP BY p.Brand

SELECT c.City, SUM(s.Quantity) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey
WHERE s.CustomerKey >= 1 AND s.CustomerKey <= 8
GROUP BY c.City

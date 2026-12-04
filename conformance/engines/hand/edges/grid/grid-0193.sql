SELECT NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey

SELECT NULLIF(COUNT(*), 0) AS v
FROM Sales AS s JOIN Customer AS c ON s.CustomerKey = c.CustomerKey

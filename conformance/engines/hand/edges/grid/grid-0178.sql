SELECT p.Color, s.StoreKey, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s LEFT JOIN Product AS p ON s.ProductKey = p.ProductKey
GROUP BY p.Color, s.StoreKey

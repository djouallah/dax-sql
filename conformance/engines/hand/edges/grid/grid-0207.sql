SELECT t.StoreKey, s.Quantity, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
GROUP BY t.StoreKey, s.Quantity

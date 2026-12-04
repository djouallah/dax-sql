SELECT t.StoreKey, COUNT(*) AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
GROUP BY t.StoreKey

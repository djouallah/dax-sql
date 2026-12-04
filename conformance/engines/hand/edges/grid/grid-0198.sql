SELECT NULLIF(COUNT(*), 0) AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey

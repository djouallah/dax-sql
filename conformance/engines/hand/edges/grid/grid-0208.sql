SELECT SUM(s.Quantity) AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey

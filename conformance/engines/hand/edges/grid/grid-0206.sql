-- a blank ProductKey compares as 0, so it is < 3
SELECT t.StoreKey, SUM(s.Quantity) AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
WHERE COALESCE(s.ProductKey, 0) < 3
GROUP BY t.StoreKey

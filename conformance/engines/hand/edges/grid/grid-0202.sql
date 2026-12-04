SELECT t."Square Meters", s.ProductKey, SUM(s.Quantity) AS v
FROM Sales AS s LEFT JOIN Store AS t ON s.StoreKey = t.StoreKey
GROUP BY t."Square Meters", s.ProductKey

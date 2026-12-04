SELECT t.CountryKey, s.ProductKey, COUNT(*) AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
GROUP BY t.CountryKey, s.ProductKey

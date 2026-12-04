SELECT t.CountryKey, SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
GROUP BY t.CountryKey

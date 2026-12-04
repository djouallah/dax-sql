SELECT t.CountryKey, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
WHERE t.CountryKey >= 5
GROUP BY t.CountryKey

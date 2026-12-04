SELECT t.CountryKey, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
WHERE COALESCE(s.Quantity, 0) <> 3
GROUP BY t.CountryKey

SELECT t.StoreKey, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s JOIN Store AS t ON s.StoreKey = t.StoreKey
WHERE lower(t.Store) <> lower('San Francisco')
GROUP BY t.StoreKey

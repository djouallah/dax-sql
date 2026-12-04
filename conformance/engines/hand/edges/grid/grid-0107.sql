SELECT t.StoreKey, t.Brand, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.StoreKey, t.Brand

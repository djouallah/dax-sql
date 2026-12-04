-- Store key by Target key, stores with a Store row
SELECT s.StoreKey, t.StoreKey AS many_side, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
GROUP BY s.StoreKey, t.StoreKey

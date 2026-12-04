-- store by target brand, stores with a Store row
SELECT s.StoreKey, t.Brand, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
GROUP BY s.StoreKey, t.Brand

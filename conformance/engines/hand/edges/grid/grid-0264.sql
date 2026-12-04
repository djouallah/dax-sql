-- opening date by target brand
SELECT s.Opened, t.Brand, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN Store AS s ON t.StoreKey = s.StoreKey
GROUP BY s.Opened, t.Brand

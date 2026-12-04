-- per store, targets before 2024-11-01
SELECT s.StoreKey, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE COALESCE(t."Date", TIMESTAMP '1899-12-30') < DATE '2024-11-01'
GROUP BY s.StoreKey

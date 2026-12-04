-- per store, targets of brand Ünïcorn (case-insensitive)
SELECT s.StoreKey, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE lower(t.Brand) = lower('Ünïcorn')
GROUP BY s.StoreKey

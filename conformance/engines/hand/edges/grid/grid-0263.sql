-- per opening date, targets with a store key
SELECT s.Opened, SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE t.StoreKey IS NOT NULL
GROUP BY s.Opened

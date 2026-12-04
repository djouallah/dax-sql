-- per store, targets of a Store row (an unmatched store key is in the blank row, excluded)
SELECT s.StoreKey, SUM(t.Target) AS v
FROM Target AS t
JOIN Store AS s ON t.StoreKey = s.StoreKey
WHERE s.StoreKey IS NOT NULL
GROUP BY s.StoreKey

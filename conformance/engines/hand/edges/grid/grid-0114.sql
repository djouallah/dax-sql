-- ordered by StoreKey, blank first
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.StoreKey
ORDER BY t.StoreKey ASC NULLS FIRST

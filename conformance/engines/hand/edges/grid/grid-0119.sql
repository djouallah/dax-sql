-- StoreKey = "AMS-01" (case-insensitive)
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
WHERE lower(t.StoreKey) = 'ams-01'
GROUP BY t.StoreKey

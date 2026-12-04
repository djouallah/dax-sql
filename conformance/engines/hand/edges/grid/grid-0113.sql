SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.StoreKey
HAVING SUM(t.Target) IS NOT NULL

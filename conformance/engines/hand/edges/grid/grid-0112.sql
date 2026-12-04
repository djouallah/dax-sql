SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.StoreKey
HAVING COALESCE(SUM(t.Target), 0) > 0

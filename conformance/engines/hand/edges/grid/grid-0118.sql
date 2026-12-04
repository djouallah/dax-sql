-- a = SUM * 2, b = SUM + 1 (blank is 0), c = COALESCE(SUM, 0)
SELECT t.StoreKey, SUM(t.Target) * 2 AS a, COALESCE(SUM(t.Target), 0) + 1 AS b, COALESCE(SUM(t.Target), 0) AS c
FROM Target AS t
GROUP BY t.StoreKey

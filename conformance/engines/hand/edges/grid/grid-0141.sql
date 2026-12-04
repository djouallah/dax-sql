SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.Brand
HAVING COALESCE(SUM(t.Target), 0) > 0

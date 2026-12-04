SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date"
HAVING COALESCE(SUM(t.Target), 0) > 0

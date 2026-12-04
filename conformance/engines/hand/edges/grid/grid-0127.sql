SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date"
HAVING SUM(t.Target) IS NOT NULL

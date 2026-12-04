SELECT t.Brand, t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.Brand, t."Date"

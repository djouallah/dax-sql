SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
WHERE t."Date" >= DATE '2024-03-01'
GROUP BY t."Date"

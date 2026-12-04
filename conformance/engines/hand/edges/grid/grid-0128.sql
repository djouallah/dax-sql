-- every date, ordered by date (blank first)
SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date"
ORDER BY t."Date" NULLS FIRST

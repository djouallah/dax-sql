SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date"
ORDER BY v DESC NULLS LAST, t."Date" NULLS FIRST

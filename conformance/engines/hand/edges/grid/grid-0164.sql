SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE t.Target IS NOT NULL
GROUP BY t."Date"

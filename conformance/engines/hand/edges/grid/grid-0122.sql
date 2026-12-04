-- per Target date, rows with a StoreKey (blank = NULL or '')
SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
WHERE t.StoreKey IS NOT NULL AND t.StoreKey <> ''
GROUP BY t."Date"

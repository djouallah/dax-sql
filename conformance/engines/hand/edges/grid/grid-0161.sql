SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE (t.Brand IS NULL OR lower(t.Brand) <> lower('Ünïcorn')) AND t.StoreKey IS NOT NULL
GROUP BY t."Date"

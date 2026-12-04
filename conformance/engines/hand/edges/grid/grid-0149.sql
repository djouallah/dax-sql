SELECT t."Date", t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t."Date", t.StoreKey

-- a blank date compares as the earliest (< any date); a blank StoreKey is not 'NYC-01'
SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE t."Date" IS NULL OR t."Date" < DATE '2024-02-01' OR t.StoreKey IS NULL OR t.StoreKey <> 'NYC-01'
GROUP BY t."Date"

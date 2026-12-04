-- a blank date is not 2024-12-01, so kept
SELECT t.Brand, SUM(t.Target) AS v FROM Target AS t
WHERE (t."Date" IS NULL OR t."Date" <> DATE '2024-12-01') AND t.StoreKey IN ('SYD-01')
GROUP BY t.Brand

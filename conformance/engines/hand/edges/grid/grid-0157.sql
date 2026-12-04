SELECT t.Brand, SUM(t.Target) AS v FROM Target AS t
WHERE t.Brand IS NOT NULL OR t.StoreKey IS NOT NULL
GROUP BY t.Brand

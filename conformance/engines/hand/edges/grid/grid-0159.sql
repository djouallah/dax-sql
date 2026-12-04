SELECT t.Brand, SUM(t.Target) AS v FROM Target AS t
WHERE t.StoreKey IS NULL OR t.StoreKey <> 'TYO-01'
GROUP BY t.Brand

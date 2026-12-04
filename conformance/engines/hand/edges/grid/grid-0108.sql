-- ISBLANK(Brand): a blank (null or empty) Brand
SELECT t.StoreKey, SUM(t.Target) AS v
FROM Target AS t
WHERE t.Brand IS NULL OR t.Brand = ''
GROUP BY t.StoreKey

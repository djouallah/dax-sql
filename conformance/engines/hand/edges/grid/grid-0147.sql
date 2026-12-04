-- rows with a Brand (blank = NULL or '')
SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
WHERE t.Brand IS NOT NULL AND t.Brand <> ''
GROUP BY t.Brand

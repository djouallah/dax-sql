-- every Brand, ordered by Brand (blank first)
SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.Brand
ORDER BY lower(t.Brand) NULLS FIRST

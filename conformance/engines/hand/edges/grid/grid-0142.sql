SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.Brand
HAVING SUM(t.Target) IS NOT NULL

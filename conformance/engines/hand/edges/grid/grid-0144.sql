SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
GROUP BY t.Brand
ORDER BY v DESC NULLS LAST, lower(t.Brand) NULLS FIRST

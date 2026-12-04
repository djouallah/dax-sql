SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
WHERE t."Date" >= DATE '2024-06-01'
GROUP BY t.Brand

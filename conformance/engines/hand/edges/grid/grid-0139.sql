SELECT t.Brand, SUM(t.Target) AS v
FROM Target AS t
WHERE t."Date" = DATE '2024-11-01' OR (t."Date" >= DATE '2023-01-01' AND t."Date" <= DATE '2023-03-01')
GROUP BY t.Brand

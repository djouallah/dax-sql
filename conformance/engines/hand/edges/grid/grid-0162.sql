SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE t."Date" IN (DATE '2023-03-01', DATE '2024-06-01') OR t."Date" IS NOT NULL
GROUP BY t."Date"

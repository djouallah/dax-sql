SELECT SUM(t.Target) AS v FROM Target AS t
WHERE t."Date" IS NULL OR t."Date" <> DATE '2024-02-01'

-- per Target date, rows with a brand on 2023-06-01; v = SUM(Target)
SELECT t."Date", SUM(t.Target) AS v FROM Target AS t
WHERE t.Brand IS NOT NULL AND t."Date" = DATE '2023-06-01'
GROUP BY t."Date"

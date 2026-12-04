-- per Target date other than 2023-10-01 (a blank date compares as unequal, so kept)
SELECT t."Date", SUM(t.Target) AS v
FROM Target AS t
WHERE t."Date" IS NULL OR t."Date" <> DATE '2023-10-01'
GROUP BY t."Date"

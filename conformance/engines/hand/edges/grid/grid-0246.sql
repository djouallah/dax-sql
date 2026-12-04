-- per day name, targets not on 2023-05-01 (a blank date is not equal to it)
SELECT d."Day Name", SUM(t.Target) AS v
FROM Target AS t
LEFT JOIN "Date" AS d ON t."Date" = d."Date"
WHERE NOT COALESCE(t."Date" = DATE '2023-05-01', false)
GROUP BY d."Day Name"

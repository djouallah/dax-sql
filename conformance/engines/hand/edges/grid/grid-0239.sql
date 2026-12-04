-- per Month of a non-blank date, targets on those dates; a month with no target rows dropped
SELECT d."Month", SUM(t.Target) AS v
FROM Target AS t
JOIN "Date" AS d ON t."Date" = d."Date"
WHERE d."Date" IS NOT NULL
GROUP BY d."Month"

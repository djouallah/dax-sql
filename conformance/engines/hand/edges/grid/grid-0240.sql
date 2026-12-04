-- months of 202306, Target summed over targets on those dates; a month with no target rows dropped
SELECT d."Month", SUM(t.Target) AS v
FROM "Date" AS d
JOIN Target AS t ON t."Date" = d."Date"
WHERE d.YearMonth = 202306 AND d."Date" IS NOT NULL
GROUP BY d."Month"

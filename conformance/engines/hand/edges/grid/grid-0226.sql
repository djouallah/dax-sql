-- sales joined to Date by ship date (LEFT join: an unmatched sale's Date columns are blank), the measure per group of matching sales
SELECT d."Quarter", NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Ship Date" = d."Date"
WHERE s.StoreKey IS NOT NULL
GROUP BY d."Quarter"

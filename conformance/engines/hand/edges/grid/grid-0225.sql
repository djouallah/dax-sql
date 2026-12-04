-- sales joined to Date by ship date (LEFT join: an unmatched sale's Date columns are blank), the measure per group of matching sales
SELECT d."Quarter", SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Ship Date" = d."Date"
WHERE d."Year Month" IS DISTINCT FROM '2023-10'
GROUP BY d."Quarter"

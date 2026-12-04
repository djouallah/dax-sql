-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT d."Year", SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"
WHERE d."Quarter" IN ('Q1', 'Q4')
GROUP BY d."Year"

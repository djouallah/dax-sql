-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT d.Weekend, COUNT(*) AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"
WHERE d."Quarter" <> 'Q4'
GROUP BY d.Weekend

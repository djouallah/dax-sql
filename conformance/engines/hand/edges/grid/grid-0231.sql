-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT d.Weekend, SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"
WHERE s."Line Number" IN (1)
GROUP BY d.Weekend

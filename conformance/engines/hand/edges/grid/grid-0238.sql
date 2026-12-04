-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT SUM(s.Quantity * s."Unit Price") AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"



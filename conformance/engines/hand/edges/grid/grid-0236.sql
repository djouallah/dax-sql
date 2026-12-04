-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT d."Year", SUM(s.Quantity) AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"
WHERE CAST(s."Ship Date" AS DATE) < DATE '2024-10-07'
GROUP BY d."Year"

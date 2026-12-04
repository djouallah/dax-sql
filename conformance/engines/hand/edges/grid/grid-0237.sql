-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT d."Year", s.CustomerKey, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"

GROUP BY d."Year", s.CustomerKey

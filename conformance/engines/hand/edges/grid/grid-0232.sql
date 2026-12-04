-- sales joined to Date by ship date (inner join), the measure per group of matching sales
SELECT d.Weekend, s.Promo, (COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)) AS v
FROM Sales AS s
 JOIN "Date" AS d ON s."Ship Date" = d."Date"

GROUP BY d.Weekend, s.Promo

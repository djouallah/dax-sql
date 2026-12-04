-- Year: the targets when July and August of it fall in one quarter; the average over colors of the
-- best customer's Jersey sales outside London (blank colors skipped).
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
r AS (SELECT y.Year,
             CASE WHEN (SELECT count(DISTINCT Quarter) FROM "Date" d WHERE d.Year = y.Year AND d.Month IN (7, 8)) = 1
                  THEN (SELECT sum(Target) FROM CityTarget) END AS m0,
             (SELECT avg(best) FROM (
                SELECT p.Color, max(cs) AS best FROM (
                  SELECT p.Color, cu.Customer, sum(s.Amount) AS cs FROM Sales s
                  JOIN Product p ON p.ProductKey = s.ProductKey JOIN Customer cu ON cu.CustomerKey = s.CustomerKey
                  JOIN "Date" d ON d."Date" = s.OrderDate
                  WHERE d.Year = y.Year AND p.Name = 'Jersey' AND cu.City IS DISTINCT FROM 'London'
                  GROUP BY p.Color, cu.Customer) p GROUP BY p.Color)) AS m1
      FROM y)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

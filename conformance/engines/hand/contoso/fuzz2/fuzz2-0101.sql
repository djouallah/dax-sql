-- Per color: sales of the last year to date (the last date of the calendar); the 3 lowest.
WITH g AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
l AS (SELECT max("Date") AS last FROM "Date"),
r AS (SELECT g.Color, (SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey, l
                       WHERE p.Color = g.Color AND s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last) AS m0 FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL QUALIFY rank() OVER (ORDER BY m0 ASC) <= 3

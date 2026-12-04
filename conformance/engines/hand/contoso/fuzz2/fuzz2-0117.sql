-- The name "Mountain Bike". Per color: sales of the last year to date, rounded.
WITH g AS (SELECT DISTINCT Color FROM Product WHERE Name = 'Mountain Bike'),
l AS (SELECT max("Date") AS last FROM "Date"),
r AS (SELECT g.Color, round((SELECT sum(s.Amount) FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey, l
                             WHERE p.Color = g.Color AND p.Name = 'Mountain Bike'
                               AND s.OrderDate BETWEEN date_trunc('year', l.last) AND l.last), 2) AS m0 FROM g)
SELECT * FROM r WHERE m0 IS NOT NULL

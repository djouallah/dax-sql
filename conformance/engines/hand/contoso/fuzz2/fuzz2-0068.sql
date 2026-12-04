-- Dates a quarter back of the whole calendar; per price: the products named Cap or Mountain Bike sold
-- from the start of the year of the last such date in quarters 1, 3, 4 to that date; the average price.
WITH dr AS (SELECT DISTINCT d."Date" FROM "Date" d WHERE d."Date" IN (SELECT "Date" - INTERVAL 3 MONTH FROM "Date")),
last AS (SELECT max(d."Date") AS last FROM "Date" d WHERE d."Date" IN (SELECT "Date" FROM dr) AND d.Quarter IN (3, 4, 1)),
pr AS (SELECT DISTINCT Price FROM Product UNION ALL SELECT NULL),
r AS (SELECT pr.Price,
        (SELECT nullif(count(*), 0) FROM Product p, last
          WHERE p.Price = pr.Price AND p.Name IN ('Cap', 'Mountain Bike')
            AND (SELECT sum(s.Amount) FROM Sales s WHERE s.ProductKey = p.ProductKey
                  AND s.OrderDate BETWEEN date_trunc('year', last.last) AND last.last) > 0) AS m0,
        (SELECT avg(p.Price) FROM Product p WHERE p.Price = pr.Price) AS m1
      FROM pr)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

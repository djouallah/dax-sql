-- Per name: the products of the name with sales from the start of the last date's year to it.
WITH lastd AS (SELECT max("Date") AS d FROM "Date"),
     n AS (SELECT DISTINCT Name FROM Product),
     r AS (SELECT n.Name,
             (SELECT NULLIF(count(*), 0) FROM Product p WHERE p.Name = n.Name AND
                (SELECT sum(s.Amount) FROM Sales s, lastd
                  WHERE s.ProductKey = p.ProductKey AND s.OrderDate BETWEEN date_trunc('year', lastd.d) AND lastd.d) > 0) AS m0
           FROM n)
SELECT * FROM r WHERE m0 IS NOT NULL

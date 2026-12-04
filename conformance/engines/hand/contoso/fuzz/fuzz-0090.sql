-- Per ship year: the orders over the products' count.
WITH y AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
     r AS (SELECT y."Year",
             (SELECT NULLIF(count(*), 0) FROM Sales s JOIN "Date" d ON d."Date" = s.ShipDate
               WHERE d."Year" IS NOT DISTINCT FROM y."Year") / (SELECT count(*) FROM Product) AS m0
           FROM y)
SELECT * FROM r WHERE m0 IS NOT NULL

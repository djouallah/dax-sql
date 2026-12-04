-- The cities table: Product's filter does not reach Customer, so it holds every city (and the blank row).
-- Plain replaces the row's city with all of them; KEEPFILTERS keeps the row's city.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     x AS (SELECT c.City, s.Amount FROM Sales s LEFT JOIN Customer c USING (CustomerKey)),
     r AS (SELECT ci.City,
             (SELECT sum(Amount) FROM x WHERE x.City IN (SELECT City FROM cities) OR (x.City IS NULL AND EXISTS (SELECT 1 FROM cities WHERE City IS NULL))) AS p,
             (SELECT sum(Amount) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City) AS k
           FROM cities ci)
SELECT * FROM r WHERE p IS NOT NULL OR k IS NOT NULL ORDER BY City NULLS FIRST

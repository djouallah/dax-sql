-- Per city (with Customer's blank row): red sales, sales of products over 100, sales in 2023.
WITH cities AS (SELECT DISTINCT City FROM Customer UNION ALL SELECT NULL),
     x AS (SELECT c.City, p.Color, p.Price, d.Year, s.Amount FROM Sales s
           LEFT JOIN Customer c USING (CustomerKey) LEFT JOIN Product p USING (ProductKey) LEFT JOIN "Date" d ON d."Date" = s.OrderDate),
     r AS (SELECT ci.City,
             (SELECT sum(Amount) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City AND Color = 'Red') AS a,
             (SELECT sum(Amount) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City AND Price > 100) AS b,
             (SELECT sum(Amount) FROM x WHERE x.City IS NOT DISTINCT FROM ci.City AND Year = 2023) AS c
           FROM cities ci)
SELECT * FROM r WHERE a IS NOT NULL OR b IS NOT NULL OR c IS NOT NULL ORDER BY City NULLS FIRST

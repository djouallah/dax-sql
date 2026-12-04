-- Per year and color: sales of customers whose sales of that color (all years) pass 1000; all sales.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
     colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
     x AS (SELECT d.Year, p.Color, c.Customer, s.Amount FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate
           LEFT JOIN Product p USING (ProductKey) LEFT JOIN Customer c USING (CustomerKey)),
     big AS (SELECT Color, Customer FROM x WHERE Customer IS NOT NULL GROUP BY ALL HAVING sum(Amount) > 1000),
     r AS (SELECT y.Year, co.Color,
             (SELECT sum(Amount) FROM x WHERE x.Year IS NOT DISTINCT FROM y.Year AND x.Color IS NOT DISTINCT FROM co.Color
                AND (x.Color, x.Customer) IN (SELECT (b.Color, b.Customer) FROM big b WHERE b.Color IS NOT DISTINCT FROM co.Color)) AS b,
             (SELECT sum(Amount) FROM x WHERE x.Year IS NOT DISTINCT FROM y.Year AND x.Color IS NOT DISTINCT FROM co.Color) AS a
           FROM years y, colors co)
SELECT * FROM r WHERE a IS NOT NULL OR b IS NOT NULL ORDER BY Year NULLS FIRST, Color NULLS FIRST

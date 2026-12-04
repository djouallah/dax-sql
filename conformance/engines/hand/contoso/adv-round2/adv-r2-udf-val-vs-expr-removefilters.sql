-- Per color (with Product's blank row): the color's sales, and all sales.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
     r AS (SELECT c.Color,
             (SELECT sum(s.Amount) FROM Sales s JOIN Product p USING (ProductKey) WHERE p.Color IS NOT DISTINCT FROM c.Color) AS v,
             (SELECT sum(Amount) FROM Sales) AS e
           FROM colors c)
SELECT * FROM r WHERE v IS NOT NULL OR e IS NOT NULL ORDER BY Color NULLS FIRST

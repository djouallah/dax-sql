-- The (Color, Price) pairs that are red or under 30 replace the row's color; KEEPFILTERS intersects.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     sp AS (SELECT p.Color, p.Price, s.Amount FROM Sales s JOIN Product p USING (ProductKey)),
     r AS (SELECT c.Color,
       (SELECT sum(Amount) FROM sp WHERE sp.Color = 'Red' OR sp.Price < 30) AS a,
       (SELECT sum(Amount) FROM sp WHERE (sp.Color = 'Red' OR sp.Price < 30) AND sp.Color IS NOT DISTINCT FROM c.Color) AS b
     FROM colors c)
SELECT * FROM r WHERE a IS NOT NULL OR b IS NOT NULL ORDER BY Color NULLS FIRST

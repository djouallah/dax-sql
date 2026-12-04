-- Per color (blank row included): red sales, and red sales kept within the group's color.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     x AS (SELECT p.Color, s.Amount FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT c.Color, (SELECT sum(Amount) FROM x WHERE Color = 'Red'),
       (SELECT sum(Amount) FROM x WHERE Color = 'Red' AND x.Color IS NOT DISTINCT FROM c.Color)
FROM colors c

-- Colors whose sales pass 1000 with their sales; every other color of ALL(Product[Color]) (the blank row's too) with a blank.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     s AS (SELECT p.Color, sum(s.Amount) AS s FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT c.Color, CASE WHEN s.s > 1000 THEN s.s END
FROM colors c LEFT JOIN s ON s.Color IS NOT DISTINCT FROM c.Color

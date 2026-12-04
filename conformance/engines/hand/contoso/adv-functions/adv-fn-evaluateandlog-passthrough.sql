-- EVALUATEANDLOG passes its value through. VALUES(Product[Color]) has Product's blank row
-- (Product is the one side of Sales and Returns).
WITH colors AS (SELECT DISTINCT Color FROM Product UNION ALL SELECT NULL),
     s AS (SELECT p.Color, sum(s.Amount) AS amt, sum(s.Qty) AS qty
           FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT c.Color, s.amt, s.qty FROM colors c LEFT JOIN s ON s.Color IS NOT DISTINCT FROM c.Color
ORDER BY c.Color NULLS FIRST

-- Per color (Product's blank row included): sales, share of all sales, the largest amount and the count of all sales.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     cs AS (SELECT p.Color, sum(s.Amount) AS amt FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT c.Color, cs.amt, cs.amt / (SELECT sum(Amount) FROM Sales), (SELECT max(Amount) FROM Sales), (SELECT count(*) FROM Sales)
FROM colors c LEFT JOIN cs ON cs.Color IS NOT DISTINCT FROM c.Color

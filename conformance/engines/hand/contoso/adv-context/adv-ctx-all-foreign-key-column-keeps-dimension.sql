-- Colors of Product plus its blank row; the color filter stays on the first two, ALL(Sales) clears it.
WITH colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     bycolor AS (SELECT p.Color, sum(s.Amount) AS v FROM Sales s JOIN Product p USING (ProductKey) GROUP BY p.Color),
     t AS (SELECT sum(Amount) AS v FROM Sales)
SELECT c.Color, b.v, b.v, t.v
FROM colors c LEFT JOIN bycolor b ON b.Color IS NOT DISTINCT FROM c.Color, t
WHERE b.v IS NOT NULL OR t.v IS NOT NULL
ORDER BY c.Color NULLS FIRST

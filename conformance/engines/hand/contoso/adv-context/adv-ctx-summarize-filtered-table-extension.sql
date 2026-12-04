-- Colors of the sale lines with Qty > 1: the sales of those lines, then all the color's sales.
WITH f AS (SELECT s.Amount, s.Qty, p.Color FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT Color, sum(Amount) FILTER (WHERE Qty > 1),
       (SELECT sum(Amount) FROM f f2 WHERE f2.Color IS NOT DISTINCT FROM f.Color)
FROM f WHERE Qty > 1 GROUP BY Color ORDER BY Color NULLS FIRST

-- Per color of Sales: its sales, all sales (REMOVEFILTERS(Sales)), its sales again (ALL(Product)).
WITH f AS (SELECT s.Amount, p.Color FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT Color, sum(Amount), (SELECT sum(Amount) FROM Sales), sum(Amount)
FROM f GROUP BY Color ORDER BY Color NULLS FIRST

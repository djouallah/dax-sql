-- Sales per color, descending, from START AT 1600 on: with a whole-number literal on the fixed-decimal
-- measure, Power BI starts after the group equal to it.
WITH t AS (SELECT p.Color, sum(s.Amount) AS s FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT Color, s FROM t WHERE s < 1600 ORDER BY s DESC

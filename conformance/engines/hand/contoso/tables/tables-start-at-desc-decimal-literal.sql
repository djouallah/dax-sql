-- Sales per color, ordered, from the START AT value on.
WITH t AS (SELECT p.Color, sum(s.Amount) AS s FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT Color, s FROM t WHERE s <= 1600.0 ORDER BY s DESC

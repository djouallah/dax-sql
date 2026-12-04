WITH t AS (SELECT p.Color, sum(s.Qty) AS q FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY p.Color)
SELECT Color, q FROM t WHERE q <= 9 ORDER BY q DESC

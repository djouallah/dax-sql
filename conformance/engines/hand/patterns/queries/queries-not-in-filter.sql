-- Every color but Red and Black (the blank color kept): sales and order lines by color, and the total.
WITH x AS (SELECT p.Color, s.Quantity * s."Net Price" AS a
           FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
           WHERE p.Color IS NULL OR p.Color NOT IN ('Red', 'Black'))
SELECT CASE WHEN grouping(Color) = 0 THEN Color END, grouping(Color) = 1 AS t, sum(a), count(*)
FROM x
GROUP BY GROUPING SETS ((Color), ())
ORDER BY t DESC, 1

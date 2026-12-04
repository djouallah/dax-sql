-- Per color (the blank row's included), its dense rank among ALL(Color, Name)'s colors (a blank first); the current row is
-- found only by the color, so a color of several names matches no single row: blank, and the row drops.
WITH r AS (SELECT DISTINCT Color, Name FROM Product UNION SELECT NULL, NULL),
c AS (SELECT Color, count(*) AS n FROM r GROUP BY Color)
SELECT Color, rk FROM (SELECT Color, n, dense_rank() OVER (ORDER BY Color ASC NULLS FIRST) AS rk FROM c) WHERE n = 1

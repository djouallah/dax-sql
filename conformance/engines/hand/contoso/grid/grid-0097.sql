SELECT Color, avg(Price) FROM Product GROUP BY ROLLUP (Color) ORDER BY Color IS NULL, Color

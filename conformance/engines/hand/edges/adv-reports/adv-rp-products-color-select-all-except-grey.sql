-- sales and total weight per Product Color but Grey and Céladon (the blank color stays, with the
-- unknown products' sales of the blank row), a total
WITH f AS (
  SELECT p.Color, s.Quantity * s."Unit Price" AS amt, s.Quantity * p.Weight AS w
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE p.Color IS NULL OR lower(p.Color) NOT IN ('grey', 'céladon')
)
SELECT Color, grouping(Color) = 1 AS t0, SUM(amt) AS amt, SUM(w) AS w
FROM f GROUP BY ROLLUP (Color)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Color COLLATE en_us NULLS FIRST

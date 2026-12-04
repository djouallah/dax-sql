-- colors with quantity and the grand total; PREVIOUS and NEXT along the colors, the total alone
WITH g AS (
  SELECT p.Color, grouping(p.Color) = 1 AS t, SUM(s.Quantity) AS q
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY ROLLUP (p.Color) HAVING q IS NOT NULL
)
SELECT
  lag(q) OVER (PARTITION BY t ORDER BY Color COLLATE en_us NULLS FIRST),
  lead(q) OVER (PARTITION BY t ORDER BY Color COLLATE en_us NULLS FIRST),
  Color, t, q, false
FROM g
ORDER BY t, Color COLLATE en_us NULLS FIRST

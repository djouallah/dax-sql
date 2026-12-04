-- brand, color, subtotals; RUNNINGSUM of quantity along each level in the visual order
WITH g AS (
  SELECT p.Brand, grouping(p.Brand) = 1 AS t1, p.Color, grouping(p.Color) = 1 AS t2, SUM(s.Quantity) AS q
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY ROLLUP (p.Brand, p.Color) HAVING q IS NOT NULL
)
SELECT
  SUM(q) OVER (PARTITION BY t1, t2 ORDER BY Brand COLLATE en_us NULLS FIRST, Color COLLATE en_us NULLS FIRST ROWS UNBOUNDED PRECEDING),
  Brand, t1, Color, t2, q, false
FROM g
ORDER BY t1, Brand COLLATE en_us NULLS FIRST, t2, Color COLLATE en_us NULLS FIRST

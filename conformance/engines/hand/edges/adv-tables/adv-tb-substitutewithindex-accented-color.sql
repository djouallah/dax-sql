-- color and brand with quantity, the color replaced by its 0-based place among the colors ascending
WITH g AS (
  SELECT p.Color, p.Brand, SUM(s.Quantity) AS q
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  GROUP BY p.Color, p.Brand HAVING q IS NOT NULL
),
c AS (
  SELECT Color, dense_rank() OVER (ORDER BY Color COLLATE en_us NULLS FIRST) - 1 AS ci
  FROM (SELECT DISTINCT Color FROM Product)
)
SELECT g.Brand, g.q, c.ci FROM g JOIN c ON c.Color IS NOT DISTINCT FROM g.Color
ORDER BY c.ci, g.Brand COLLATE en_us NULLS FIRST

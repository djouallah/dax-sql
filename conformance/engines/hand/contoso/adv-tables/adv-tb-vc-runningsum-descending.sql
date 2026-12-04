-- the visual calculation's column comes first, the densify flag last
WITH a AS (SELECT p.Color AS color, grouping(p.Color) = 1 AS t, sum(s.Amount) AS s
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey GROUP BY ROLLUP (p.Color) HAVING sum(s.Amount) IS NOT NULL)
SELECT sum(s) OVER (PARTITION BY t ORDER BY color DESC NULLS LAST ROWS UNBOUNDED PRECEDING), color, t, s, false FROM a ORDER BY t, color NULLS FIRST

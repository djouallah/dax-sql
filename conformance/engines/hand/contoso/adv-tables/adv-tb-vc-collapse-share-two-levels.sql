WITH f AS (SELECT c.Category AS cat, p.Color AS color, s.Amount FROM Sales s
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN Category c ON c.CategoryKey = p.CategoryKey),
g AS (SELECT cat, color, grouping(cat) = 1 AS t1, grouping(color) = 1 AS t2, sum(Amount) AS s
  FROM f GROUP BY ROLLUP (cat, color) HAVING sum(Amount) IS NOT NULL),
tot AS (SELECT s FROM g WHERE t1),
ct AS (SELECT cat, s FROM g WHERE t2 AND NOT t1)
SELECT CASE WHEN g.t1 THEN g.s / g.s WHEN g.t2 THEN g.s / (SELECT s FROM tot) ELSE g.s / ct.s END,
  g.cat, g.t1, g.color, g.t2, g.s, false
FROM g LEFT JOIN ct ON ct.cat IS NOT DISTINCT FROM g.cat
ORDER BY g.t1, g.cat NULLS FIRST, g.t2, g.color NULLS FIRST

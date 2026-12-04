-- brands containing "ünï" (case-insensitive, accent-sensitive): sales per Product Color, a total
WITH f AS (
  SELECT p.Color, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE lower(p.Brand) LIKE '%' || lower('ünï') || '%'
)
SELECT Color, grouping(Color) = 1 AS t0, SUM(amt) AS amt
FROM f GROUP BY ROLLUP (Color)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Color COLLATE en_us NULLS FIRST

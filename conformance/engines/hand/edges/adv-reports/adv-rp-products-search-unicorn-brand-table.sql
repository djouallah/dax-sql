-- brands containing "UNI" (case-insensitive, accent-sensitive): sales and quantity per Product Color, a total
WITH f AS (
  SELECT p.Color, s.Quantity * s."Unit Price" AS amt, s.Quantity AS q
  FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE lower(p.Brand) LIKE '%' || lower('UNI') || '%'
)
SELECT Color, grouping(Color) = 1 AS t0, SUM(amt) AS amt, SUM(q) AS q
FROM f GROUP BY ROLLUP (Color)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Color COLLATE en_us NULLS FIRST

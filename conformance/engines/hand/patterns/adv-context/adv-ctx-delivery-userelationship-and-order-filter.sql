WITH s AS (SELECT year("Order Date") AS oy, year("Delivery Date") AS dy, Quantity * "Net Price" AS a FROM Sales),
y AS (SELECT DISTINCT Year FROM "Date"),
r AS (
  SELECT y.Year,
    (SELECT sum(a) FROM s WHERE oy = y.Year) AS o,
    (SELECT sum(a) FROM s WHERE dy = y.Year) AS d,
    (SELECT sum(a) FROM s WHERE oy = y.Year AND dy = y.Year) AS od
  FROM y)
SELECT Year, o, d, d, od FROM r
WHERE o IS NOT NULL OR d IS NOT NULL OR od IS NOT NULL
ORDER BY Year

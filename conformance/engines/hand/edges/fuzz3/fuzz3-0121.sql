-- brands (with the blank) x weekend (with Date's blank row): the total weight
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
w AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
s AS (
  SELECT p.Brand, d.Weekend, s.Quantity * p.Weight AS w
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey LEFT JOIN "Date" d ON d."Date" = s."Order Date"
)
SELECT b.Brand, w.Weekend,
  (SELECT SUM(s.w) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand AND s.Weekend IS NOT DISTINCT FROM w.Weekend) AS m0
FROM b, w

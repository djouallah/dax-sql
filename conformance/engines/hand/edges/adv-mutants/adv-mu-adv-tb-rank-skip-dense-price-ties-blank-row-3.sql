-- per product (Brand, ProductKey): quantity, and its rank in its brand among all products and the
-- blank row (unmatched keys' sales, brand blank) by quantity descending (blank after zero, before
-- negatives), then key
WITH a AS (SELECT Brand, ProductKey FROM Product UNION ALL SELECT NULL, NULL),
s AS (SELECT p.ProductKey AS pk, s.Quantity FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
q AS (SELECT a.Brand, a.ProductKey, (SELECT SUM(Quantity) FROM s WHERE s.pk IS NOT DISTINCT FROM a.ProductKey) AS q FROM a),
r AS (
  SELECT *, rank() OVER (PARTITION BY Brand ORDER BY COALESCE(q, 0) DESC, q IS NULL, ProductKey ASC NULLS FIRST) AS r
  FROM q
)
SELECT Brand, ProductKey, q, r FROM r WHERE ProductKey IS NOT NULL
ORDER BY Brand NULLS FIRST, r, ProductKey

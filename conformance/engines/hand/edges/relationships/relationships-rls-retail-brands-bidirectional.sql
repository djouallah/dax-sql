-- Retail role: Customer keeps its Retail rows (not its blank row), so Sales keeps the lines of
-- retail customers; per product brand (Product's blank row in the NULL brand) those lines and the
-- customers they reach back; Product itself is not filtered by the role
WITH c AS (SELECT CustomerKey FROM Customer WHERE Segment = 'Retail'),
p AS (SELECT ProductKey, Brand FROM Product)
, pb AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
b AS (SELECT Brand FROM pb),
s AS (
  SELECT pr.Brand, s.CustomerKey, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Product pr ON pr.ProductKey = s.ProductKey
  WHERE s.CustomerKey IN (SELECT CustomerKey FROM c)
),
m AS (
  SELECT b.Brand,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS lines,
    (SELECT SUM(amt) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS sales,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS cust,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS custnb,
    (SELECT NULLIF(COUNT(DISTINCT CustomerKey), 0) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS crows,
    (SELECT COUNT(*) FROM p WHERE p.Brand IS NOT DISTINCT FROM b.Brand) AS products
  FROM b
)
SELECT * FROM m ORDER BY Brand NULLS FIRST

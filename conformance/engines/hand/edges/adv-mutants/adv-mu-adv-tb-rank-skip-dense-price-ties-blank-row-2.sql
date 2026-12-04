-- brands (the NULL brand merged with the blank row: unmatched products' sales): quantity, and its
-- dense rank descending among all brands
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
s AS (SELECT p.Brand, s.Quantity FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey),
q AS (SELECT b.Brand, (SELECT SUM(Quantity) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS q FROM b)
SELECT Brand, q, (SELECT COUNT(DISTINCT COALESCE(o.q, 0)) FROM q o WHERE COALESCE(o.q, 0) > COALESCE(q.q, 0)) + 1 AS r
FROM q
ORDER BY r, Brand NULLS FIRST

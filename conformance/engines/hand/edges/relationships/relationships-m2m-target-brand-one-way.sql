-- per Target[Brand] (Target has no blank row): the many-to-many filters only Product -> Target, so
-- Product and Sales see every row until CROSSFILTER BOTH: then the products of that brand (the
-- NULL target brand reaches the blank product brand, Product's blank row with it) and their sales
WITH p AS (SELECT ProductKey, Brand FROM Product),
pb AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
b AS (SELECT DISTINCT Brand FROM Target),
s AS (SELECT pr.Brand, s.Quantity * s."Unit Price" AS amt FROM Sales s LEFT JOIN Product pr ON pr.ProductKey = s.ProductKey)
SELECT b.Brand,
  (SELECT SUM(Target) FROM Target t WHERE t.Brand IS NOT DISTINCT FROM b.Brand),
  (SELECT COUNT(*) FROM p),
  (SELECT SUM(amt) FROM s),
  (SELECT NULLIF(COUNT(*), 0) FROM p WHERE p.Brand IS NOT DISTINCT FROM b.Brand),
  (SELECT SUM(amt) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand)
FROM b ORDER BY b.Brand NULLS FIRST

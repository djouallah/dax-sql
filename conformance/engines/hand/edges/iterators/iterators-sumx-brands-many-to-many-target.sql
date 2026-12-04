-- By Product[Brand] and a total. Product filters Target over the many-to-many on Brand: a brand's
-- targets are the target rows of that brand (the blank brand: the NULL target brand); Ghost, which
-- no product has, counts only at the total. Sales by brand (the blank brand: the NULL-brand product
-- and Product's blank row, unknown and NULL product keys). Targets summed over the brands, rows,
-- sales, and sales over target.
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
s AS (SELECT p.Brand, x.Quantity * x."Unit Price" AS amt FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
per AS (
  SELECT b.Brand, false AS tot,
    (SELECT SUM(Target) FROM Target t WHERE t.Brand IS NOT DISTINCT FROM b.Brand) AS tgt,
    (SELECT NULLIF(COUNT(*), 0) FROM Target t WHERE t.Brand IS NOT DISTINCT FROM b.Brand) AS rws,
    (SELECT SUM(amt) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS sales
  FROM b),
r AS (
  SELECT Brand, tot, tgt, tgt AS summed, rws, sales FROM per
  UNION ALL
  SELECT NULL, true, (SELECT SUM(Target) FROM Target), (SELECT SUM(tgt) FROM per),
    (SELECT NULLIF(COUNT(*), 0) FROM Target), (SELECT SUM(amt) FROM s))
SELECT Brand, tot, tgt, summed, rws, sales, CASE WHEN COALESCE(tgt, 0) <> 0 THEN sales / tgt END
FROM r
WHERE tgt IS NOT NULL OR rws IS NOT NULL OR sales IS NOT NULL
ORDER BY tot, Brand COLLATE en_us NULLS FIRST

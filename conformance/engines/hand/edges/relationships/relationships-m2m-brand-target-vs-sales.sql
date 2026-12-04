-- per product brand (Product's blank row in the NULL brand): its products, the targets of that
-- brand through the many-to-many (a NULL target brand meets the blank product brand), its sales
WITH p AS (SELECT ProductKey, Brand FROM Product),
pb AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
b AS (SELECT Brand FROM pb),
s AS (SELECT pr.Brand, s.Quantity * s."Unit Price" AS amt FROM Sales s LEFT JOIN Product pr ON pr.ProductKey = s.ProductKey),
m AS (
  SELECT b.Brand,
    (SELECT COUNT(*) FROM p WHERE p.Brand IS NOT DISTINCT FROM b.Brand) AS products,
    (SELECT SUM(Target) FROM Target t WHERE t.Brand IS NOT DISTINCT FROM b.Brand) AS tgt,
    (SELECT NULLIF(COUNT(*), 0) FROM Target t WHERE t.Brand IS NOT DISTINCT FROM b.Brand) AS trows,
    (SELECT SUM(amt) FROM s WHERE s.Brand IS NOT DISTINCT FROM b.Brand) AS sales
  FROM b
)
SELECT Brand, products, tgt, trows, sales, CASE WHEN tgt <> 0 THEN sales / tgt END
FROM m ORDER BY Brand NULLS FIRST

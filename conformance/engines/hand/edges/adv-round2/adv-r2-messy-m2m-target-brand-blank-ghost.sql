-- by Product[Brand] with a total: the many-to-many brand target (the blank brand takes the targets
-- of a blank brand; Ghost, a brand no product has, only the total), sales (the blank brand: the product without a
-- brand and unknown products), their ratio
WITH pb AS (SELECT DISTINCT Brand FROM Product WHERE Brand IS NOT NULL),
t AS (SELECT Brand, Target FROM Target),
s AS (
  SELECT p.Brand, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
g AS (SELECT Brand, false AS total FROM pb UNION ALL SELECT NULL, false UNION ALL SELECT NULL, true),
m AS (
  SELECT g.Brand, g.total,
    (SELECT SUM(Target) FROM t WHERE g.total OR t.Brand IS NOT DISTINCT FROM g.Brand) AS tgt,
    (SELECT SUM(amt) FROM s WHERE g.total OR s.Brand IS NOT DISTINCT FROM g.Brand) AS sa
  FROM g)
SELECT Brand, total, tgt, sa, sa / NULLIF(tgt, 0) AS ratio
FROM m WHERE tgt IS NOT NULL OR sa IS NOT NULL
ORDER BY total, Brand COLLATE en_us NULLS FIRST

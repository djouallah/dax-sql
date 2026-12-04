-- Pairs of brands A < B (VALUES of Product[Brand]: the blank row's blank brand too, smallest), the
-- orders holding both.
WITH b AS (SELECT DISTINCT Brand FROM Product UNION SELECT ''),
ob AS (SELECT DISTINCT p.Brand, sa."Order Number" FROM Sales sa JOIN Product p USING (ProductKey)),
pairs AS (SELECT a.Brand AS A, b2.Brand AS B FROM b a, b b2 WHERE a.Brand < b2.Brand)
SELECT CASE WHEN A = '' THEN NULL ELSE A END, B,
  (SELECT NULLIF(count(*), 0) FROM ob x JOIN ob y ON x."Order Number" = y."Order Number" WHERE x.Brand = pairs.A AND y.Brand = pairs.B)
FROM pairs ORDER BY A, B

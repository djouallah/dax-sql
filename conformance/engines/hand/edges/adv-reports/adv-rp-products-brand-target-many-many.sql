-- 2024, per Product Brand > Color with subtotals: sales (by order date), the target of the brands of
-- the products in scope (many-to-many on Brand, Product filters Target; a blank target brand is
-- reached by the blank brand, an unknown one only by the grand total), sales over target
WITH pr AS (  -- Product's rows and its blank row
  SELECT ProductKey, Brand, Color FROM Product UNION ALL SELECT NULL, NULL, NULL
),
f AS (
  SELECT p.Brand, p.Color, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE year(s."Order Date") = 2024
),
t AS (SELECT Brand, Target FROM Target WHERE year("Date") = 2024),
cells AS (
  SELECT Brand, Color, false AS t0, false AS t1 FROM pr GROUP BY Brand, Color
  UNION ALL SELECT Brand, NULL, false, true FROM pr GROUP BY Brand
  UNION ALL SELECT NULL, NULL, true, true
),
m AS (
  SELECT c.*,
    (SELECT SUM(amt) FROM f WHERE c.t0 OR (f.Brand IS NOT DISTINCT FROM c.Brand AND (c.t1 OR f.Color IS NOT DISTINCT FROM c.Color))) AS amt,
    CASE WHEN c.t0 THEN (SELECT SUM(Target) FROM t)
      ELSE (SELECT SUM(Target) FROM t WHERE EXISTS (
        SELECT 1 FROM pr WHERE pr.Brand IS NOT DISTINCT FROM t.Brand AND pr.Brand IS NOT DISTINCT FROM c.Brand
          AND (c.t1 OR pr.Color IS NOT DISTINCT FROM c.Color)))
    END AS tgt
  FROM cells AS c
)
SELECT Brand, Color, t0, t1, amt, tgt, CASE WHEN tgt <> 0 THEN amt / tgt END AS vs
FROM m WHERE amt IS NOT NULL OR tgt IS NOT NULL
ORDER BY t0 DESC, Brand COLLATE en_us NULLS FIRST, t1 DESC, Color COLLATE en_us NULLS FIRST

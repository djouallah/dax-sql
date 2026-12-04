-- brand then color, with each brand's subtotal and the grand total; quantity and margin %
WITH s AS (
  SELECT p.Brand, p.Color, s.Quantity AS q, s.Quantity * s."Unit Price" AS amt, s.Quantity * s."Unit Cost" AS cost
  FROM Sales s LEFT JOIN Product p ON p.ProductKey = s.ProductKey
),
g AS (
  SELECT Brand, Color, grouping(Brand) = 1 AS bt, grouping(Color) = 1 AS ct,
    SUM(q) AS q, SUM(amt) AS amt, SUM(cost) AS cost
  FROM s GROUP BY ROLLUP (Brand, Color)
)
SELECT Brand, Color, bt, ct, q,
  CASE WHEN amt IS NULL OR amt = 0 THEN NULL ELSE (coalesce(amt, 0) - coalesce(cost, 0)) / amt END AS m
FROM g
WHERE q IS NOT NULL OR (amt IS NOT NULL AND amt <> 0)
ORDER BY bt, Brand COLLATE en_us NULLS FIRST, ct, Color COLLATE en_us NULLS FIRST

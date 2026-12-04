-- PAR-01's 2024 target rows by date, store and brand: the target, and the sales of that store and
-- brand (the NULL brand takes Product's blank row: products Product lacks) ordered within the
-- target date's month
WITH g AS (
  SELECT t."Date" AS d, t.StoreKey AS sk, t.Brand AS br, SUM(t.Target) AS tgt
  FROM Target t JOIN "Date" dd ON dd."Date" = t."Date"
  WHERE t.StoreKey = 'PAR-01' AND dd."Year" = 2024
  GROUP BY ALL
),
s AS (
  SELECT st.StoreKey AS sk, p.Brand AS br, s."Order Date" AS od, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  JOIN Store st ON st.StoreKey = s.StoreKey
  LEFT JOIN Product p ON p.ProductKey = s.ProductKey
)
SELECT g.d, g.sk, g.br, g.tgt,
  (SELECT SUM(amt) FROM s WHERE s.sk = g.sk AND s.br IS NOT DISTINCT FROM g.br AND s.od BETWEEN g.d AND last_day(g.d)),
  (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.sk = g.sk AND s.br IS NOT DISTINCT FROM g.br AND s.od BETWEEN g.d AND last_day(g.d))
FROM g ORDER BY g.d, g.br NULLS FIRST

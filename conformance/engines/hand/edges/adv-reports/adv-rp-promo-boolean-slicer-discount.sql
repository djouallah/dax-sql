-- promo sales lines per Product Brand (the blank brand with the unknown products), a total: average
-- discount, loyalty points, margin over sales
WITH f AS (
  SELECT p.Brand, s.Discount, s."Loyalty Points" AS lp, s.Quantity * s."Unit Price" AS amt,
    s.Quantity * CAST(s."Unit Cost" AS DECIMAL(38, 4)) AS cost
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE s.Promo
)
SELECT Brand, grouping(Brand) = 1 AS t0, AVG(Discount) AS d, SUM(lp) AS lp,
  CASE WHEN SUM(amt) <> 0 THEN (SUM(amt) - SUM(cost)) / SUM(amt) END AS mpct
FROM f GROUP BY ROLLUP (Brand)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, Brand COLLATE en_us NULLS FIRST

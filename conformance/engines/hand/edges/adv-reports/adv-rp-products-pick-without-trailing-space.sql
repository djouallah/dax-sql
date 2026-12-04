-- products named "Desk Fan" or "Spaced Lamp" (text compared as stored, spaces too, case aside: neither
-- "Desk Fan " nor " Spaced Lamp" is picked): sales and quantity per key, a total
WITH f AS (
  SELECT p.ProductKey, s.Quantity * s."Unit Price" AS amt, s.Quantity AS q
  FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
  WHERE lower(p.Product) IN ('desk fan', 'spaced lamp')
)
SELECT ProductKey, grouping(ProductKey) = 1 AS t0, SUM(amt) AS amt, SUM(q) AS q
FROM f GROUP BY ROLLUP (ProductKey)
HAVING COUNT(*) > 0
ORDER BY t0 DESC, ProductKey NULLS FIRST

-- SUMMARIZE(Sales, Date[Year], Product[Color], MIN(Target[Target]), [Sales Amount]):
-- groups of Sales by its related Date and Product (blank row for an unmatched key). MIN(Target)
-- under the group's rows of expanded Sales: Target rows whose (date, store) pair is one of the
-- group's (blank row when unmatched) together with the brand of the product (M:M), one tuple.
WITH s AS (
  SELECT d."Year" AS yr, p."Color" AS color, d."Date" AS dk, st."StoreKey" AS sk, p."Brand" AS brand,
         p."ProductKey" AS pk, f."Quantity" * f."Unit Price" AS amt
  FROM Sales f
  LEFT JOIN "Date" d ON d."Date" = f."Order Date"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  LEFT JOIN Store st ON st."StoreKey" = f."StoreKey"
),
t AS (
  SELECT d."Date" AS dk, st."StoreKey" AS sk, t."Brand" AS brand, t."Target" AS tgt
  FROM Target t
  LEFT JOIN "Date" d ON d."Date" = t."Date"
  LEFT JOIN Store st ON st."StoreKey" = t."StoreKey"
),
g AS (SELECT yr, color, sum(amt) AS amt FROM s GROUP BY ALL)
SELECT g.yr, g.color,
  (SELECT min(t.tgt) FROM t
   WHERE EXISTS (SELECT 1 FROM s WHERE s.yr IS NOT DISTINCT FROM g.yr AND s.color IS NOT DISTINCT FROM g.color
                   AND s.dk IS NOT DISTINCT FROM t.dk AND s.sk IS NOT DISTINCT FROM t.sk
                   AND s.brand = t.brand)) AS m0,
  g.amt
FROM g

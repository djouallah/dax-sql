-- products (key, name; the blank row with the unknown keys' sales) of a negative margin: margin and
-- average discount, a total over them
WITH f AS (
  SELECT p.ProductKey, p.Product, s.Discount, s.Quantity * s."Unit Price" AS amt,
    s.Quantity * CAST(s."Unit Cost" AS DECIMAL(38, 4)) AS cost
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
),
neg AS (
  SELECT ProductKey, Product FROM f GROUP BY ProductKey, Product HAVING SUM(amt) - SUM(cost) < 0
)
SELECT ProductKey, Product, grouping(ProductKey) = 1 AS t0, SUM(amt) - SUM(cost) AS margin, AVG(Discount) AS d
FROM f WHERE EXISTS (SELECT 1 FROM neg WHERE neg.ProductKey IS NOT DISTINCT FROM f.ProductKey AND neg.Product IS NOT DISTINCT FROM f.Product)
GROUP BY GROUPING SETS ((ProductKey, Product), ())
HAVING COUNT(*) > 0
ORDER BY t0 DESC, ProductKey NULLS FIRST, Product COLLATE en_us NULLS FIRST

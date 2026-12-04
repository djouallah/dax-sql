-- Europe role: only sales of stores in Europe are visible. Per (ProductKey, Product) of Product
-- and its blank row: the items are the product keys; each item's sales are taken under the current
-- name too (context transition replaces only the key filter), so an item counts when its name
-- matches the current one (a NULL name matches the blank row)
WITH p AS (SELECT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL),
s AS (
  SELECT pp.ProductKey AS pk, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  JOIN Store st ON st.StoreKey = s.StoreKey
  JOIN Country c ON c.CountryKey = st.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey AND lower(r.Region) = 'europe'
  LEFT JOIN Product pp ON pp.ProductKey = s.ProductKey
),
k AS (
  SELECT p.ProductKey, p.Product, (SELECT SUM(amt) FROM s WHERE s.pk IS NOT DISTINCT FROM p.ProductKey) AS amt
  FROM p
),
cum AS (
  SELECT c.ProductKey, c.Product, c.amt,
    CASE WHEN c.amt IS NOT NULL THEN
      (SELECT CASE WHEN COALESCE(SUM(i.amt), 0) <> 0 THEN SUM(i.amt) FILTER (WHERE COALESCE(i.amt, 0) >= c.amt) / SUM(i.amt) END
       FROM k i WHERE i.Product IS NOT DISTINCT FROM c.Product)
    END AS pct
  FROM k c
)
SELECT ProductKey, Product, amt, pct,
  CASE WHEN pct IS NOT NULL THEN CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END END AS cls
FROM cum
WHERE amt IS NOT NULL OR pct IS NOT NULL
ORDER BY ProductKey NULLS FIRST

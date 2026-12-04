-- per (ProductKey, Product) of Product and its blank row (unmatched keys' sales): the items are the
-- product names (NULL name merged with the blank row); each item's sales are taken under the
-- current key too (context transition replaces only the name filter)
WITH p AS (SELECT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL),
s AS (
  SELECT pp.ProductKey AS pk, s.Quantity * s."Unit Price" AS amt
  FROM Sales s LEFT JOIN Product pp ON pp.ProductKey = s.ProductKey
),
cur AS (
  SELECT p.ProductKey, p.Product, (SELECT SUM(amt) FROM s WHERE s.pk IS NOT DISTINCT FROM p.ProductKey) AS amt
  FROM p
),
names AS (SELECT DISTINCT Product AS nm FROM p),
items AS (
  -- item m's sales under (key k, name m): the key's sales when its name is m
  SELECT c.ProductKey, n.nm, CASE WHEN c.Product IS NOT DISTINCT FROM n.nm THEN c.amt END AS si
  FROM cur c, names n
),
cum AS (
  SELECT c.ProductKey, c.Product, c.amt,
    CASE WHEN c.amt IS NOT NULL THEN
      (SELECT CASE WHEN COALESCE(SUM(si), 0) <> 0 THEN SUM(si) FILTER (WHERE COALESCE(si, 0) >= c.amt) / SUM(si) END
       FROM items i WHERE i.ProductKey IS NOT DISTINCT FROM c.ProductKey)
    END AS pct
  FROM cur c
)
SELECT ProductKey, Product, amt, pct,
  CASE WHEN pct IS NOT NULL THEN CASE WHEN pct <= 0.7 THEN 'A' WHEN pct <= 0.9 THEN 'B' ELSE 'C' END END AS cls
FROM cum
WHERE amt IS NOT NULL OR pct IS NOT NULL
ORDER BY ProductKey NULLS FIRST

-- per product (and Product's blank row, reached by sales of unknown products): its sales; the
-- grouped Product[Product] stays a filter under ALLSELECTED(Product[ProductKey]), so the items are
-- the keys of the same product name: the share of their sales held by those selling as much or more
WITH k AS (SELECT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL),
s AS (
  SELECT k.ProductKey, k.Product,
    (SELECT SUM(x.Quantity * x."Unit Price") FROM Sales x
     WHERE CASE WHEN k.ProductKey IS NULL THEN x.ProductKey IS NULL OR x.ProductKey NOT IN (SELECT ProductKey FROM Product)
                ELSE x.ProductKey = k.ProductKey END) AS amt
  FROM k),
c AS (
  SELECT ProductKey, Product, amt,
    (SELECT SUM(b.amt) FROM s b WHERE b.Product IS NOT DISTINCT FROM a.Product AND COALESCE(b.amt, 0) >= a.amt)
      / NULLIF((SELECT SUM(b.amt) FROM s b WHERE b.Product IS NOT DISTINCT FROM a.Product), 0) AS cum
  FROM s a WHERE amt IS NOT NULL)
SELECT ProductKey, Product, amt, cum,
  CASE WHEN cum IS NULL THEN NULL WHEN cum <= 0.7 THEN 'A' WHEN cum <= 0.9 THEN 'B' ELSE 'C' END
FROM c
ORDER BY ProductKey NULLS FIRST

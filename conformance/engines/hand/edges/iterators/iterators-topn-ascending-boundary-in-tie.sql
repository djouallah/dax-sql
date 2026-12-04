-- TOPN 5 ascending by Sales Amount over ALL(Product[Product]) (the blank name: the NULL name plus
-- Product's blank row, which holds the unknown and NULL product keys' sales; the two Gadgets one
-- name), a blank compared as 0, every row tied with the fifth kept.
WITH s AS (
  SELECT p.Product, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
n AS (
  SELECT k.Product, (SELECT SUM(amt) FROM s WHERE s.Product IS NOT DISTINCT FROM k.Product) AS sales
  FROM (SELECT Product FROM Product UNION SELECT NULL) k),
r AS (SELECT *, RANK() OVER (ORDER BY COALESCE(sales, 0)) AS rk FROM n)
SELECT Product, Product IS NULL, sales
FROM r WHERE rk <= 5
ORDER BY sales NULLS FIRST, Product COLLATE en_us NULLS FIRST, Product IS NULL

-- ALL(Product[Product]) (the blank name: the NULL name plus Product's blank row, which holds the
-- unknown and NULL product keys' sales; "" apart; the two Gadgets one name) with Sales Amount;
-- RANKX descending, skip and dense, a blank compared as 0.
WITH s AS (
  SELECT p.Product, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN Product p ON p.ProductKey = x.ProductKey),
n AS (
  SELECT k.Product, (SELECT SUM(amt) FROM s WHERE s.Product IS NOT DISTINCT FROM k.Product) AS sales
  FROM (SELECT Product FROM Product UNION SELECT NULL) k)
SELECT Product, Product IS NULL, sales,
  RANK() OVER (ORDER BY COALESCE(sales, 0) DESC) AS rs,
  DENSE_RANK() OVER (ORDER BY COALESCE(sales, 0) DESC)
FROM n
ORDER BY rs, Product COLLATE en_us NULLS FIRST, Product IS NULL

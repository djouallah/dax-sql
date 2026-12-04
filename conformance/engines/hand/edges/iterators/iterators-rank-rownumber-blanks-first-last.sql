-- ALL(ProductKey, Product) (with Product's blank row, whose quantity is the unknown and NULL
-- product keys') with Total Quantity; by quantity descending: a dense rank with blanks last, a
-- skip rank with blanks first, and a row number tie-broken by the key (blanks by default between 0
-- and the negatives).
WITH s AS (
  SELECT CASE WHEN x.ProductKey IN (SELECT ProductKey FROM Product) THEN x.ProductKey END AS pk, x.Quantity
  FROM Sales x),
p AS (
  SELECT k.ProductKey, k.Product, (SELECT SUM(Quantity) FROM s WHERE s.pk IS NOT DISTINCT FROM k.ProductKey) AS qty
  FROM (SELECT DISTINCT ProductKey, Product FROM Product UNION ALL SELECT NULL, NULL) k)
SELECT ProductKey, Product, qty,
  DENSE_RANK() OVER (ORDER BY qty DESC NULLS LAST),
  RANK() OVER (ORDER BY qty DESC NULLS FIRST),
  ROW_NUMBER() OVER (ORDER BY COALESCE(qty, -0.5) DESC, ProductKey ASC NULLS FIRST)
FROM p
ORDER BY ProductKey NULLS FIRST

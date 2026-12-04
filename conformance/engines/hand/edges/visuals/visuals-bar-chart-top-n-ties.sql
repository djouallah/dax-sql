-- Total Quantity per Product name (sales of no product: the blank row, a blank name),
-- the top 3 by quantity (ties at the third kept), ordered by quantity desc, name
WITH q AS (
  SELECT p.Product, SUM(s.Quantity) AS qty
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
  GROUP BY p.Product
  HAVING SUM(s.Quantity) IS NOT NULL
), r AS (
  SELECT *, rank() OVER (ORDER BY qty DESC, lower(Product) NULLS FIRST) AS rk FROM q
)
SELECT Product, qty FROM r WHERE rk <= 3
ORDER BY qty DESC, lower(Product) NULLS FIRST

-- WINDOW(1, ABS, 0, REL) over the (Brand, Product) pairs, partitioned by Brand and ordered by
-- Product: each pair's running set is its brand's pairs up to it; the quantity of the sales whose
-- product is one of those pairs.
WITH p AS (
  SELECT DISTINCT Brand, Product FROM Product),
w AS (
  SELECT Brand, Product,
         row_number() OVER (PARTITION BY Brand ORDER BY Product COLLATE en_us ASC NULLS FIRST) AS rn
  FROM p),
q AS (
  SELECT pr.Brand, pr.Product, sum(s.Quantity) AS qty
  FROM Sales s JOIN Product pr ON s.ProductKey = pr.ProductKey
  GROUP BY pr.Brand, pr.Product)
SELECT w.Brand, w.Product,
       (SELECT sum(q.qty) FROM w w2 JOIN q ON q.Brand IS NOT DISTINCT FROM w2.Brand
                                       AND q.Product IS NOT DISTINCT FROM w2.Product
        WHERE w2.Brand IS NOT DISTINCT FROM w.Brand AND w2.rn <= w.rn) AS cum
FROM w
ORDER BY w.Brand COLLATE en_us ASC NULLS FIRST, w.Product COLLATE en_us ASC NULLS FIRST

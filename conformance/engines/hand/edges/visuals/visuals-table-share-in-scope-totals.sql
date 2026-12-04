-- Brand > Product (sales of no product: blank brand and name) with a subtotal per brand and a grand
-- total. Share In Scope: a product row, its Sales Amount over its brand's; a brand row, over all
-- sales; the grand total, 1. Rows with both blank dropped.
WITH f AS (
  SELECT p.Brand, p.Product, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s LEFT JOIN Product AS p ON p.ProductKey = s.ProductKey
), g AS (
  SELECT Brand, Product, grouping(Brand) = 1 AS t0, grouping(Product) = 1 AS t1, SUM(amt) AS amount
  FROM f GROUP BY ROLLUP (Brand, Product)
), b AS (
  SELECT Brand, amount AS brand_amount FROM g WHERE t1 AND NOT t0
), v AS (
  SELECT g.*,
    CASE
      WHEN NOT g.t1 THEN CASE WHEN coalesce(b.brand_amount, 0) = 0 THEN NULL ELSE g.amount / b.brand_amount END
      WHEN NOT g.t0 THEN CASE WHEN coalesce((SELECT SUM(amt) FROM f), 0) = 0 THEN NULL ELSE g.amount / (SELECT SUM(amt) FROM f) END
      ELSE 1
    END AS share
  FROM g LEFT JOIN b ON b.Brand IS NOT DISTINCT FROM g.Brand
)
SELECT Brand, Product, t0, t1, amount, share FROM v
WHERE amount IS NOT NULL OR share IS NOT NULL
ORDER BY t0 DESC, Brand IS NOT NULL, lower(Brand), t1 DESC, Product IS NOT NULL, lower(Product)

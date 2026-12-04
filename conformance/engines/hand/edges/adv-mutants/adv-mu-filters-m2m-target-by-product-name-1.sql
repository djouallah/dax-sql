-- Retail role: only Retail customers' sales (Target is not reached from Customer). Per product
-- name in the list (case ignored): sales; the targets of the brands of the products of that name
-- (many-to-many on Brand, a blank brand matching a blank target brand); the brands; with the name
-- filter removed every target; ALLSELECTED(Product) the targets of the listed names' brands
WITH l(nm) AS (VALUES ('Gadget'), ('Twin A'), ('Never Sold'), ('Ångström Gauge'), ('Container Ship'), ('Šunka Slicer')),
sel AS (SELECT p.* FROM Product p WHERE lower(p.Product) IN (SELECT lower(nm) FROM l)),
s AS (
  SELECT p.Product, s.Quantity * s."Unit Price" AS amt
  FROM Sales s
  JOIN Customer k ON k.CustomerKey = s.CustomerKey AND lower(k.Segment) = 'retail'
  JOIN Product p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Product FROM sel),
m AS (
  SELECT g.Product,
    (SELECT SUM(amt) FROM s WHERE s.Product = g.Product) AS amt,
    (SELECT SUM(t.Target) FROM Target t WHERE EXISTS (SELECT 1 FROM sel WHERE sel.Product = g.Product AND sel.Brand IS NOT DISTINCT FROM t.Brand)) AS tgt,
    (SELECT string_agg(DISTINCT COALESCE(Brand, ''), ', ' ORDER BY COALESCE(Brand, '')) FROM sel WHERE sel.Product = g.Product) AS brands,
    (SELECT SUM(Target) FROM Target) AS tgt_all,
    (SELECT SUM(t.Target) FROM Target t WHERE EXISTS (SELECT 1 FROM sel WHERE sel.Brand IS NOT DISTINCT FROM t.Brand)) AS tgt_sel
  FROM g
)
SELECT Product, amt, tgt, brands, tgt_all, tgt_sel, CASE WHEN COALESCE(tgt, 0) <> 0 THEN amt / tgt END
FROM m
ORDER BY Product COLLATE NOACCENT.NOCASE

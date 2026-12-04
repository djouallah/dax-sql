-- Six product names selected, by Product[Product]: sales, and the target of the brands of the
-- products of that name (the many-to-many on Brand; a blank brand meets Target's blank brand), those
-- brands, the target with no Product filter left (every target), the target of the selection's
-- brands (ALLSELECTED), and sales over target
WITH sel AS (
  SELECT * FROM Product
  WHERE Product IN ('Gadget', 'Twin A', 'Never Sold', 'Ångström Gauge', 'Container Ship', 'Šunka Slicer')
),
f AS (
  SELECT p.Product, s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
),
g AS (SELECT DISTINCT Product FROM sel),
m AS (
  SELECT g.Product,
    (SELECT SUM(amt) FROM f WHERE f.Product = g.Product) AS sales,
    (SELECT SUM(Target) FROM Target AS t WHERE EXISTS (
       SELECT 1 FROM sel WHERE sel.Product = g.Product AND lower(sel.Brand) IS NOT DISTINCT FROM lower(t.Brand))) AS target,
    (SELECT string_agg(COALESCE(Brand, ''), ', ' ORDER BY COALESCE(Brand, '') COLLATE en_us)
       FROM (SELECT DISTINCT Brand FROM sel WHERE sel.Product = g.Product)) AS brands,
    (SELECT SUM(Target) FROM Target) AS all_target,
    (SELECT SUM(Target) FROM Target AS t WHERE EXISTS (
       SELECT 1 FROM sel WHERE lower(sel.Brand) IS NOT DISTINCT FROM lower(t.Brand))) AS sel_target
  FROM g
)
SELECT Product, sales, target, brands, all_target, sel_target,
  CASE WHEN target <> 0 THEN sales / target END
FROM m
ORDER BY Product COLLATE en_us

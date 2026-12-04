-- the listed product names (Gadget is two products, of two brands); Target over the many-to-many
-- on Brand (the brands of the row's products, a blank brand meeting the blank one); REMOVEFILTERS(Product[Brand]) leaves the product
-- filter, so the same; Via Treatas: the row's brands put on Target[Brand] directly
WITH lst AS (
  SELECT * FROM (VALUES ('Gadget'), ('Twin A'), ('Never Sold'), ('Ångström Gauge')) AS t(v)
), names AS (
  SELECT DISTINCT p.Product FROM Product AS p JOIN lst ON lower(p.Product) = lower(lst.v)
), r AS (
  SELECT n.Product,
    (SELECT SUM(t.Target) FROM Target AS t WHERE EXISTS (SELECT 1 FROM Product AS p WHERE p.Product = n.Product AND t.Brand IS NOT DISTINCT FROM p.Brand)) AS target,
    (SELECT SUM(t.Target) FROM Target AS t WHERE EXISTS (SELECT 1 FROM Product AS p WHERE p.Product = n.Product AND t.Brand IS NOT DISTINCT FROM p.Brand)) AS target_nb,
    (SELECT SUM(t.Target) FROM Target AS t WHERE EXISTS (SELECT 1 FROM Product AS p
      WHERE p.Product = n.Product AND t.Brand IS NOT DISTINCT FROM p.Brand)) AS via
  FROM names AS n
)
SELECT * FROM r
WHERE target IS NOT NULL OR target_nb IS NOT NULL OR via IS NOT NULL
ORDER BY strip_accents(lower(Product)), Product

-- brands kept by the TREATAS list (an exact match: neither "ÜNÏCORN" nor
-- "unicorn" is Ünïcorn); Target over the many-to-many on Brand, Sales through the products;
-- Target Allselected: the brands of the list, the row's brand removed
WITH lst AS (
  SELECT * FROM (VALUES ('Contoso'), ('unicorn'), ('ÜNÏCORN')) AS t(v)
), brands AS (
  SELECT DISTINCT p.Brand FROM Product AS p JOIN lst ON p.Brand = lst.v
), r AS (
  SELECT b.Brand,
    (SELECT SUM(t.Target) FROM Target AS t WHERE lower(t.Brand) = lower(b.Brand)) AS target,
    (SELECT SUM(s.Quantity * s."Unit Price") FROM Sales AS s JOIN Product AS p ON p.ProductKey = s.ProductKey
      WHERE p.Brand = b.Brand) AS sales,
    (SELECT SUM(t.Target) FROM Target AS t WHERE lower(t.Brand) IN (SELECT lower(Brand) FROM brands)) AS target_all
  FROM brands AS b
)
SELECT * FROM r
WHERE target IS NOT NULL OR sales IS NOT NULL OR target_all IS NOT NULL
ORDER BY lower(Brand)

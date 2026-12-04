-- Brand Contoso, no Date filter. [Sales ISO Week PY]: sales of ISO year MAX(ISO Year) - 1 (every ISO
-- week selected). [Orders In Transit EOP]: orders placed by the last date and delivered after it.
WITH d AS (SELECT max("ISO Year") AS y, max("Date") AS last FROM "Date"),
s AS (
  SELECT s.*, dd."ISO Year" AS iso_year
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN "Date" dd ON dd."Date" = s."Order Date"
  WHERE p.Brand = 'Contoso'
),
r AS (
  SELECT 'Contoso' AS Brand,
    (SELECT sum(Quantity * "Net Price") FROM s, d WHERE s.iso_year = d.y - 1) AS m0,
    (SELECT nullif(count(DISTINCT "Order Number"), 0) FROM s, d WHERE "Order Date" <= d.last AND "Delivery Date" > d.last) AS m1
)
SELECT * FROM r WHERE m0 IS NOT NULL OR m1 IS NOT NULL

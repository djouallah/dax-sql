-- per store x weekend x brand (each with its blank row): m0 the sales shipped 2023-12-16..2024-01-11
-- (the innermost DATESBETWEEN wins; a filter on 'Date'[Date] drops the weekend), m1 the largest
-- discount, m2 never a store with more than 1000 lines: blank
WITH stores AS (SELECT DISTINCT Store FROM Store UNION SELECT NULL),
wk AS (SELECT DISTINCT Weekend FROM "Date" UNION SELECT NULL),
brands AS (SELECT DISTINCT Brand FROM Product UNION SELECT NULL),
s AS (
  SELECT st.Store, d.Weekend, p.Brand, s.Discount, s.Quantity * s."Unit Price" AS amt, sd."Date" AS sd
  FROM Sales s LEFT JOIN Store st ON st.StoreKey = s.StoreKey LEFT JOIN Product p ON p.ProductKey = s.ProductKey
  LEFT JOIN "Date" d ON d."Date" = s."Order Date" LEFT JOIN "Date" sd ON sd."Date" = s."Ship Date"
),
lines AS (SELECT Store, Weekend, Brand, COUNT(*) AS n FROM s GROUP BY ALL),
m AS (
  SELECT a.Store, w.Weekend, b.Brand,
    (SELECT SUM(amt) FROM s WHERE s.Store IS NOT DISTINCT FROM a.Store AND s.Brand IS NOT DISTINCT FROM b.Brand
       AND s.sd BETWEEN DATE '2023-12-16' AND DATE '2024-01-11') AS m0,
    (SELECT MAX(Discount) FROM s WHERE s.Store IS NOT DISTINCT FROM a.Store AND s.Brand IS NOT DISTINCT FROM b.Brand
       AND s.Weekend IS NOT DISTINCT FROM w.Weekend) AS m1,
    (SELECT NULLIF(COUNT(*), 0) FROM lines l WHERE l.Weekend IS NOT DISTINCT FROM w.Weekend AND l.Brand IS NOT DISTINCT FROM b.Brand
       AND l.Store IS NOT DISTINCT FROM a.Store AND l.n > 1000) AS m2
  FROM stores a, wk w, brands b
)
SELECT * FROM m WHERE m0 IS NOT NULL OR m1 IS NOT NULL OR m2 IS NOT NULL

-- Role France: Sales holds only French customers' lines. Six months: sales, and through those
-- lines both ways, their products' brands.
WITH s AS (
  SELECT s.*, d."Year Month" AS ym FROM Sales s JOIN Customer k ON k.CustomerKey = s.CustomerKey
  JOIN "Date" d ON d.Date = s."Order Date" WHERE k.Country = 'France'),
m AS (SELECT DISTINCT "Year Month" AS ym FROM "Date" WHERE "Year Month" IN ('2023-04', '2023-05', '2023-06', '2024-07', '2024-08', '2024-09')),
pm AS (SELECT DISTINCT s.ym, p.ProductKey, p.Brand FROM s JOIN Product p ON p.ProductKey = s.ProductKey)
SELECT m.ym,
  (SELECT sum(Quantity * "Net Price") FROM s WHERE s.ym = m.ym),
  (SELECT nullif(count(DISTINCT Brand), 0) FROM pm WHERE pm.ym = m.ym),
  (SELECT nullif(count(DISTINCT Brand), 0) FROM pm WHERE pm.ym = m.ym),
  (SELECT nullif(count(*), 0) FROM pm WHERE pm.ym = m.ym),
  (SELECT string_agg(DISTINCT Brand, ', ' ORDER BY Brand) FROM pm WHERE pm.ym = m.ym)
FROM m WHERE EXISTS (SELECT 1 FROM s WHERE s.ym = m.ym) ORDER BY m.ym

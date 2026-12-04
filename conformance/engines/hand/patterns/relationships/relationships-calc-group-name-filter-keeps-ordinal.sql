-- Bikes sales by Time Intelligence ordinal and year (2023, 2024). A filter on the ordinal alone
-- selects no item: the measure is plain on every row; a CALCULATE filter on the item name applies
-- that item (PY: same period last year; YTD: the year to its last date) on every row.
WITH items(ord) AS (SELECT DISTINCT * FROM (VALUES (0), (1), (2), (3), (4), (5))),
     f AS (
  SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS amt
  FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey
  JOIN Subcategory sc ON sc.SubcategoryKey = p.SubcategoryKey
  JOIN Category c ON c.CategoryKey = sc.CategoryKey
  WHERE c.Category = 'Bikes'),
     years AS (
  SELECT "Year", MAX("Date") AS mx FROM "Date" WHERE "Year" IN (2023, 2024) GROUP BY "Year"),
     base AS (
  SELECT y."Year",
         (SELECT SUM(amt) FROM f JOIN "Date" d ON d."Date" = f.dt WHERE d."Year" = y."Year") AS c,
         (SELECT SUM(amt) FROM f WHERE f.dt IN (
            SELECT d."Date" - INTERVAL 1 YEAR FROM "Date" d WHERE d."Year" = y."Year")) AS p,
         (SELECT SUM(amt) FROM f WHERE year(f.dt) = year(y.mx) AND f.dt <= y.mx) AS ytd
  FROM years y)
SELECT i.ord, "Year", c, p, ytd FROM items i CROSS JOIN base
WHERE c IS NOT NULL OR p IS NOT NULL OR ytd IS NOT NULL
ORDER BY i.ord, "Year"

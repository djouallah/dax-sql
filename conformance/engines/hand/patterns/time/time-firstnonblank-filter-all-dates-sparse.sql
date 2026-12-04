-- By month of 2024 for Touring Bike C: its sales, its first sale day on or after the month's first
-- date and its last sale day up to the month's last date (over all dates, the product's filter
-- kept).
WITH m AS (SELECT "Year Month", MIN("Date") AS lo, MAX("Date") AS hi FROM "Date" WHERE "Year" = 2024 GROUP BY ALL),
ps AS (
  SELECT s."Order Date" AS d, SUM(s."Quantity" * s."Net Price") AS amt
  FROM "Sales" s JOIN "Product" p ON p."ProductKey" = s."ProductKey" JOIN "Date" dd ON dd."Date" = s."Order Date"
  WHERE p."Product" = 'Touring Bike C' GROUP BY 1),
v AS (
  SELECT m."Year Month",
    (SELECT SUM(amt) FROM ps WHERE ps.d BETWEEN m.lo AND m.hi) AS sales,
    (SELECT MIN(d) FROM ps WHERE ps.d >= m.lo AND ps.amt IS NOT NULL) AS nxt,
    (SELECT MAX(d) FROM ps WHERE ps.d <= m.hi AND ps.amt IS NOT NULL) AS lst
  FROM m)
SELECT * FROM v WHERE sales IS NOT NULL OR nxt IS NOT NULL OR lst IS NOT NULL ORDER BY "Year Month"

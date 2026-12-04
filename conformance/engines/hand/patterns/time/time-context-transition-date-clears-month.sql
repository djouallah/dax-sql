-- February of each year: its days; over every date of the Date table, context transition sets a
-- Date filter that (marked date table) drops Year and Month: all the days and all the sales; over
-- the visible dates, February's sales.
WITH feb AS (SELECT "Year", COUNT(*) AS days FROM "Date" WHERE "Month" = 2 GROUP BY "Year"),
fs AS (SELECT d."Year", SUM(s."Quantity" * s."Net Price") AS amt FROM "Sales" s JOIN "Date" d ON d."Date" = s."Order Date" WHERE d."Month" = 2 GROUP BY d."Year")
SELECT f."Year", f.days,
  (SELECT COUNT(*) FROM "Date"),
  (SELECT SUM("Quantity" * "Net Price") FROM "Sales" WHERE "Order Date" IN (SELECT "Date" FROM "Date")),
  fs.amt
FROM feb f LEFT JOIN fs ON fs."Year" = f."Year"
ORDER BY f."Year"

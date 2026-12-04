-- By fiscal year (2023, 2024) and fiscal month: sales, and sales from the fiscal year's July 1
-- to the month's last date.
WITH m AS (SELECT "Fiscal Year", "Fiscal Month", MIN("Date") AS lo, MAX("Date") AS hi FROM "Date" WHERE "Fiscal Year" IN (2023, 2024) GROUP BY ALL),
r AS (SELECT *, CASE WHEN month(hi) >= 7 THEN make_date(year(hi), 7, 1) ELSE make_date(year(hi) - 1, 7, 1) END AS fy_lo FROM m),
v AS (
  SELECT "Fiscal Year", "Fiscal Month",
    (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" BETWEEN r.lo AND r.hi) AS sales,
    (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" BETWEEN r.fy_lo AND r.hi) AS ytd
  FROM r)
SELECT * FROM v WHERE sales IS NOT NULL OR ytd IS NOT NULL ORDER BY "Fiscal Year", "Fiscal Month"

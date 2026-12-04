-- By fiscal month of fiscal year 2025 (June 30 year end): sales from the fiscal year's first date
-- (July 1) to the month's last date.
WITH m AS (SELECT "Fiscal Month", MAX("Date") AS hi FROM "Date" WHERE "Fiscal Year" = 2025 GROUP BY ALL),
lo AS (SELECT MIN("Date") AS lo FROM "Date" WHERE "Fiscal Year" = 2025),
v AS (SELECT m."Fiscal Month", (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" BETWEEN lo.lo AND m.hi) AS ytd FROM m, lo)
SELECT * FROM v WHERE ytd IS NOT NULL ORDER BY "Fiscal Month"

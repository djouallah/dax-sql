-- Fiscal YTD (year end June 30) per fiscal month of fiscal year 2024: dates from the fiscal year's
-- July 1 to the month's last day; Budget reached through the YearMonth values of those dates.
WITH fm AS (
  SELECT "Fiscal Month", MAX("Date") AS hi FROM "Date" WHERE "Fiscal Year" = 2024 GROUP BY "Fiscal Month"),
rng AS (
  SELECT "Fiscal Month", hi,
         CASE WHEN month(hi) >= 7 THEN make_date(year(hi), 7, 1) ELSE make_date(year(hi) - 1, 7, 1) END AS lo
  FROM fm)
SELECT r."Fiscal Month",
  (SELECT SUM(b."Budget") FROM "Budget" b WHERE b."YearMonth" IN
     (SELECT d."YearMonth" FROM "Date" d WHERE d."Date" BETWEEN r.lo AND r.hi)) AS budget,
  (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" BETWEEN r.lo AND r.hi) AS sales
FROM rng r
WHERE budget IS NOT NULL OR sales IS NOT NULL
ORDER BY r."Fiscal Month"

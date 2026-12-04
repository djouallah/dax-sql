-- Fiscal YTD (June 30 year end) by month of 2024: from the fiscal year's July 1 to the month's
-- last day. The calendar YTD item's Date filter is replaced by the inner DATESYTD's, which (a
-- filter on the marked date table's Date column) also drops the Year filter: the same value.
WITH m AS (SELECT "Year Month", MAX("Date") AS hi FROM "Date" WHERE "Year" = 2024 GROUP BY "Year Month"),
r AS (SELECT "Year Month", hi, CASE WHEN month(hi) >= 7 THEN make_date(year(hi), 7, 1) ELSE make_date(year(hi) - 1, 7, 1) END AS lo FROM m),
v AS (SELECT r."Year Month", (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" BETWEEN r.lo AND r.hi) AS f FROM r)
SELECT "Year Month", f, f FROM v WHERE f IS NOT NULL ORDER BY "Year Month"

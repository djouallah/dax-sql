-- Each day of March 2024 alone, moved back a month: the same day of February, or its last day
-- for a day February does not have; the sales of that day.
WITH d AS (SELECT "Date" FROM "Date" WHERE "YearMonth" = 202403)
SELECT d."Date", 1,
  (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s JOIN "Date" t ON t."Date" = s."Order Date"
   WHERE t."Date" = CAST(d."Date" - INTERVAL 1 MONTH AS DATE))
FROM d ORDER BY d."Date"

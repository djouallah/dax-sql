-- Each day of February 2024 alone, moved forward a month: the same day of March (a single day is
-- not a run that reaches the moved month's end).
WITH d AS (SELECT "Date" FROM "Date" WHERE "YearMonth" = 202402),
m AS (
  SELECT d."Date", t."Date" AS moved
  FROM d LEFT JOIN "Date" t ON t."Date" = CAST(d."Date" + INTERVAL 1 MONTH AS DATE))
SELECT "Date", CASE WHEN moved IS NOT NULL THEN 1 END, moved, moved FROM m
WHERE moved IS NOT NULL ORDER BY "Date"

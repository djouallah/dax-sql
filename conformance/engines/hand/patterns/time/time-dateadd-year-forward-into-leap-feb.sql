-- Each day of February 2023 alone, moved forward a year: the same month and day of 2024 (a single
-- day is not a run that reaches the moved month's end), with that day's sales.
WITH d AS (SELECT "Date" FROM "Date" WHERE "YearMonth" = 202302),
m AS (
  SELECT d."Date", t."Date" AS moved
  FROM d LEFT JOIN "Date" t ON t."Date" = CAST(d."Date" + INTERVAL 1 YEAR AS DATE))
SELECT m."Date", CASE WHEN moved IS NOT NULL THEN 1 END, moved, moved,
  (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" = m.moved)
FROM m WHERE moved IS NOT NULL ORDER BY m."Date"

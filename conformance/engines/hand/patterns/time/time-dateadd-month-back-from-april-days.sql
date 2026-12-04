-- Each day of April 2024 alone, moved back a month: the same day of March (a single day is not a
-- run that reaches the moved month's end), with its sales.
WITH d AS (SELECT "Date" FROM "Date" WHERE "YearMonth" = 202404),
m AS (
  SELECT d."Date", t."Date" AS moved
  FROM d LEFT JOIN "Date" t ON t."Date" = CAST(d."Date" - INTERVAL 1 MONTH AS DATE))
SELECT m."Date", NULLIF(COUNT(m.moved), 0), m.moved, m.moved,
  (SELECT SUM(s."Quantity" * s."Net Price") FROM "Sales" s WHERE s."Order Date" = m.moved)
FROM m GROUP BY m."Date", m.moved ORDER BY m."Date"

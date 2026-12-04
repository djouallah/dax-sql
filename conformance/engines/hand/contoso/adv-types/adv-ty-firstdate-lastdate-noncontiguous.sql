-- FIRSTDATE / LASTDATE of the chosen days, on the date table and on the fact's order dates they filter
WITH d AS (SELECT "Date" AS dt FROM "Date" WHERE CAST("Date" AS DATE) IN (DATE '2024-02-29', DATE '2023-07-04', DATE '2024-12-31', DATE '2024-01-10'))
SELECT (SELECT min(dt) FROM d), (SELECT max(dt) FROM d),
  (SELECT min(s.OrderDate) FROM Sales s WHERE s.OrderDate IN (SELECT dt FROM d)),
  (SELECT max(s.OrderDate) FROM Sales s WHERE s.OrderDate IN (SELECT dt FROM d))

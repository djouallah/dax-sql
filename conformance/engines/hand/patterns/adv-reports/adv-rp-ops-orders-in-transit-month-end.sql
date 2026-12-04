-- By Year Month of 2024: orders placed by the month's end and delivered after it (twice), and orders active
-- in the month (placed by its end, delivered on or after its start).
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY 1),
g AS (SELECT ym,
  (SELECT nullif(count(DISTINCT "Order Number"), 0) FROM Sales WHERE "Order Date" <= hi AND "Delivery Date" > hi) AS t,
  (SELECT nullif(count(DISTINCT "Order Number"), 0) FROM Sales WHERE "Order Date" <= hi AND "Delivery Date" >= lo) AS a
  FROM m)
SELECT ym, t, t, a FROM g WHERE t IS NOT NULL OR a IS NOT NULL ORDER BY ym

-- 2024 by month: orders placed, and orders placed but not delivered on the month's last day.
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY 1),
g AS (SELECT m.ym,
  (SELECT nullif(count(DISTINCT s."Order Number"), 0) FROM Sales s WHERE s."Order Date" BETWEEN m.lo AND m.hi) AS orders,
  (SELECT nullif(count(DISTINCT s."Order Number"), 0) FROM Sales s WHERE s."Order Date" <= m.hi AND s."Delivery Date" > m.hi) AS transit
  FROM m)
SELECT * FROM g WHERE orders IS NOT NULL OR transit IS NOT NULL ORDER BY ym

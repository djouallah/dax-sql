-- By month of 2024: distinct customers in the 90 days up to the month end, in the month, and to date.
WITH m AS (SELECT YearMonth, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY YearMonth),
r AS (SELECT m.YearMonth,
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" > m.hi - INTERVAL 90 DAY AND "Order Date" <= m.hi) AS a90,
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" BETWEEN m.lo AND m.hi) AS mon,
  (SELECT NULLIF(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" <= m.hi) AS td
  FROM m)
SELECT * FROM r WHERE a90 IS NOT NULL OR mon IS NOT NULL OR td IS NOT NULL ORDER BY YearMonth

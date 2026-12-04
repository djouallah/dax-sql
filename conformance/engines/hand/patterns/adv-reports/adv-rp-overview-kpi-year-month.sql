-- KPI for 2024: by Year Month, sales and the same period last year; then the 2024 totals.
WITH s AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS amt FROM Sales),
m AS (SELECT "Year Month" AS ym, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY 1),
g AS (SELECT ym,
  (SELECT sum(amt) FROM s WHERE d BETWEEN lo AND hi) AS cur,
  (SELECT sum(amt) FROM s WHERE d IN (SELECT x."Date" FROM "Date" x WHERE x."Date" + INTERVAL 1 YEAR BETWEEN lo AND hi)) AS py
  FROM m)
SELECT ym, cur, py FROM g WHERE cur IS NOT NULL OR py IS NOT NULL ORDER BY ym;
WITH s AS (SELECT "Order Date" AS d, Quantity * "Net Price" AS amt FROM Sales)
SELECT (SELECT sum(amt) FROM s JOIN "Date" x ON x."Date" = s.d WHERE x.Year = 2024),
       (SELECT sum(amt) FROM s WHERE d IN (SELECT x."Date" - INTERVAL 1 YEAR FROM "Date" x WHERE x.Year = 2024))

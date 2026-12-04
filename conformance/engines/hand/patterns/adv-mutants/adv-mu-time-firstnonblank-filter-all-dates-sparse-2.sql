-- Months of 2024 for one product: its sales in the month; the first day with sales on or after the
-- month's first day and the last day with sales on or before its last day, over all dates (a filter on
-- 'Date'[Date] of the date table replaces the year and month filters): those days (FIRSTNONBLANK / LASTNONBLANK); the product name compared case-insensitively.
-- Months whose three values are all blank are dropped.
WITH daily AS (SELECT s."Order Date" AS dt, SUM(s."Quantity" * s."Net Price") AS amt
               FROM Sales s JOIN Product p ON p."ProductKey" = s."ProductKey"
               WHERE lower(p."Product") = lower('touring bike c')
               GROUP BY 1),
m AS (SELECT "Year Month" AS ym, MIN("Date") AS lo, MAX("Date") AS hi FROM "Date" WHERE "Year" = 2024 GROUP BY 1),
g AS (SELECT m.ym,
             (SELECT SUM(amt) FROM daily WHERE dt BETWEEN m.lo AND m.hi) AS sales,
             (SELECT MIN(dt) FROM daily WHERE dt >= m.lo) AS nxt,
             (SELECT MAX(dt) FROM daily WHERE dt <= m.hi) AS lst
      FROM m)
SELECT g.ym, g.sales, nx.dt, lx.dt
FROM g LEFT JOIN daily nx ON nx.dt = g.nxt LEFT JOIN daily lx ON lx.dt = g.lst
WHERE g.sales IS NOT NULL OR g.nxt IS NOT NULL OR g.lst IS NOT NULL
ORDER BY g.ym

-- Months of 2024: lost customers on a 30-day and a 90-day window.
WITH m AS (SELECT "Year Month" AS ym, min(Date) AS lo, max(Date) AS hi FROM "Date" WHERE Year = 2024 GROUP BY ALL),
l AS (SELECT m.ym, m.lo, m.hi, t.lst FROM m, LATERAL (
        SELECT CustomerKey, max("Order Date") AS lst FROM Sales WHERE "Order Date" <= m.hi GROUP BY ALL) t),
r AS (
  SELECT m.ym,
         (SELECT nullif(count(*), 0) FROM l WHERE l.ym = m.ym AND l.lst + 30 >= l.lo AND l.lst + 30 <= l.hi) AS l30,
         (SELECT nullif(count(*), 0) FROM l WHERE l.ym = m.ym AND l.lst + 90 >= l.lo AND l.lst + 90 <= l.hi) AS l90
  FROM m)
SELECT * FROM r WHERE l30 IS NOT NULL OR l90 IS NOT NULL ORDER BY ym

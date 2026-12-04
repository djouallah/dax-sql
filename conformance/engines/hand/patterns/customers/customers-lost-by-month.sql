-- Months of 2023: customers whose last order up to the month's end turns 90 days old inside the month.
WITH m AS (SELECT "Year Month" AS ym, min(Date) AS lo, max(Date) AS hi FROM "Date" WHERE Year = 2023 GROUP BY ALL),
r AS (
  SELECT m.ym,
         (SELECT nullif(count(*), 0) FROM (
             SELECT CustomerKey, max("Order Date") AS lst FROM Sales WHERE "Order Date" <= m.hi GROUP BY ALL) t
           WHERE lst + 90 >= m.lo AND lst + 90 <= m.hi) AS lost,
         (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales WHERE "Order Date" BETWEEN m.lo AND m.hi) AS n
  FROM m)
SELECT * FROM r WHERE lost IS NOT NULL OR n IS NOT NULL ORDER BY ym

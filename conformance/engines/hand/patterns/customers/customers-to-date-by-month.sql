-- 2023 by month: buyers up to the month's end, buyers whose first order ever is in or after the
-- month, and the month's buyers.
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS mind, max("Date") AS maxd FROM "Date" WHERE "Year" = 2023 GROUP BY ALL),
f AS (SELECT CustomerKey, min("Order Date") AS firstever FROM Sales GROUP BY ALL),
r AS (
  SELECT m.ym,
    (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s WHERE s."Order Date" <= m.maxd) AS todate,
    (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s JOIN f USING (CustomerKey)
      WHERE s."Order Date" BETWEEN m.mind AND m.maxd AND f.firstever >= m.mind) AS new,
    (SELECT nullif(count(DISTINCT s.CustomerKey), 0) FROM Sales s WHERE s."Order Date" BETWEEN m.mind AND m.maxd) AS cust
  FROM m)
SELECT * FROM r WHERE todate IS NOT NULL OR new IS NOT NULL OR cust IS NOT NULL ORDER BY ym

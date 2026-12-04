-- Role France: Customer filtered to France, Sales through it. By month of 2024: orders ordered on
-- or before the month end and delivered after it; ordered by the month end and delivered from its
-- start; orders in the month.
WITH s AS (SELECT sa.* FROM Sales sa JOIN Customer c USING (CustomerKey) WHERE c.Country = 'France'),
m AS (SELECT YearMonth, min("Date") AS lo, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY YearMonth),
r AS (SELECT m.YearMonth,
  (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM s WHERE "Order Date" <= m.hi AND "Delivery Date" > m.hi) AS tr,
  (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM s WHERE "Order Date" <= m.hi AND "Delivery Date" >= m.lo) AS act,
  (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM s WHERE "Order Date" BETWEEN m.lo AND m.hi) AS o
  FROM m)
SELECT * FROM r WHERE tr IS NOT NULL OR act IS NOT NULL OR o IS NOT NULL ORDER BY YearMonth

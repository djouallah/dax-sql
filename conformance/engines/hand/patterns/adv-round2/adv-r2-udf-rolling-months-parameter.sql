-- Per month of 2024: sales over the 3 and 6 months ending at the month's end (from the 1st of the
-- earliest month: the end date is a month end), and orders over 3.
WITH m AS (SELECT YearMonth, max("Date") AS hi FROM "Date" WHERE Year = 2024 GROUP BY YearMonth),
r AS (SELECT m.YearMonth,
  (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" >= date_trunc('month', m.hi) - INTERVAL 2 MONTH AND "Order Date" <= m.hi) AS r3,
  (SELECT sum(Quantity * "Net Price") FROM Sales WHERE "Order Date" >= date_trunc('month', m.hi) - INTERVAL 5 MONTH AND "Order Date" <= m.hi) AS r6,
  (SELECT NULLIF(count(DISTINCT "Order Number"), 0) FROM Sales WHERE "Order Date" >= date_trunc('month', m.hi) - INTERVAL 2 MONTH AND "Order Date" <= m.hi) AS o3
  FROM m)
SELECT * FROM r WHERE r3 IS NOT NULL OR r6 IS NOT NULL OR o3 IS NOT NULL ORDER BY YearMonth

-- By Year Month of 2024: new customers (first order ever in or after the month's start), returning, new customers' sales.
WITH m AS (SELECT "Year Month" AS ym, min("Date") AS mind, max("Date") AS maxd FROM "Date" WHERE Year = 2024 GROUP BY 1),
first AS (SELECT CustomerKey AS ck, min("Order Date") AS fd FROM Sales GROUP BY 1),
f AS (SELECT m.ym, m.mind, s.CustomerKey AS ck, s.Quantity * s."Net Price" AS amt, first.fd
      FROM Sales s JOIN m ON s."Order Date" BETWEEN m.mind AND m.maxd JOIN first ON first.ck = s.CustomerKey)
SELECT ym,
  nullif(count(DISTINCT ck) FILTER (WHERE fd >= mind), 0),
  nullif(count(DISTINCT ck) FILTER (WHERE fd < mind), 0),
  sum(amt) FILTER (WHERE fd >= mind)
FROM f GROUP BY ym ORDER BY ym

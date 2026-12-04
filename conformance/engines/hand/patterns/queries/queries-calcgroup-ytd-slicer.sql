-- YTD on each month of 2023: sales and distinct orders from 2023-01-01 to the month's last day.
WITH mo AS (SELECT Month, min(Date) AS lo, max(Date) AS hi FROM "Date" WHERE Year = 2023 GROUP BY Month),
s AS (SELECT "Order Date" AS d, "Order Number" AS o, Quantity * "Net Price" AS a FROM Sales)
SELECT * FROM (
  SELECT mo.Month,
    (SELECT sum(a) FROM s WHERE s.d BETWEEN make_date(year(mo.hi), 1, 1) AND mo.hi) AS a,
    (SELECT nullif(count(DISTINCT o), 0) FROM s WHERE s.d BETWEEN make_date(year(mo.hi), 1, 1) AND mo.hi) AS o
  FROM mo)
WHERE a IS NOT NULL OR o IS NOT NULL
ORDER BY Month

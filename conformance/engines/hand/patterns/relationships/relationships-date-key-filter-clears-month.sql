-- A filter on the marked date table's key drops the year and month filters; one on Day keeps the
-- group's date (and year, month) filters, so it is the day's sales.
WITH s AS (SELECT "Order Date" AS dt, Quantity * "Net Price" AS a FROM Sales),
d AS (SELECT Date FROM "Date" WHERE Year = 2024 AND Month = 2),
r AS (SELECT d.Date,
        (SELECT sum(a) FROM s WHERE dt = d.Date) AS sales,
        (SELECT sum(a) FROM s WHERE dt >= d.Date) AS from_date
      FROM d)
SELECT Date, sales, from_date, sales FROM r
WHERE sales IS NOT NULL OR from_date IS NOT NULL
ORDER BY Date

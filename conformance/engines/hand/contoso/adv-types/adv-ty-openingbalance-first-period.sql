-- OPENINGBALANCE*: the expression on the day before the period of the last visible date (outside the date table
-- here: MAX, COUNTROWS and SUM of no rows are blank); CLOSINGBALANCEMONTH: on the month's last date in the table
WITH l AS (SELECT CAST(max("Date") AS DATE) AS d FROM "Date" WHERE "Year" = 2023 AND "Month" = 1),
t AS (
  SELECT CAST(date_trunc('year', d) AS DATE) - 1 AS y, CAST(date_trunc('quarter', d) AS DATE) - 1 AS q,
         CAST(date_trunc('month', d) AS DATE) - 1 AS m,
         (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE date_trunc('month', "Date") = date_trunc('month', d)) AS cm
  FROM l)
SELECT (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE CAST("Date" AS DATE) = t.y),
       (SELECT nullif(count(*), 0) FROM "Date" WHERE CAST("Date" AS DATE) = t.q),
       (SELECT sum(s.Amount) FROM Sales s JOIN "Date" dd ON s.OrderDate = dd."Date" WHERE CAST(dd."Date" AS DATE) = t.m),
       (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE CAST("Date" AS DATE) = t.cm)
FROM t

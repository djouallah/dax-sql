-- OPENINGBALANCE*: the expression on the day before the period (year, June-end year, quarter, month) of the last
-- visible date; here MAX of the dates, which is that day when the date table has it
WITH l AS (SELECT CAST(max("Date") AS DATE) AS d FROM "Date" WHERE "Year" = 2024 AND "Month" = 5),
t AS (
  SELECT CAST(date_trunc('year', d) AS DATE) - 1 AS y,
         make_date(CAST(year(d) - CASE WHEN month(d) <= 6 THEN 1 ELSE 0 END AS INTEGER), 7, 1) - 1 AS fy,
         CAST(date_trunc('quarter', d) AS DATE) - 1 AS q,
         CAST(date_trunc('month', d) AS DATE) - 1 AS m
  FROM l)
SELECT (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE CAST("Date" AS DATE) = t.y),
       (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE CAST("Date" AS DATE) = t.fy),
       (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE CAST("Date" AS DATE) = t.q),
       (SELECT CAST(max("Date") AS DATE) FROM "Date" WHERE CAST("Date" AS DATE) = t.m)
FROM t

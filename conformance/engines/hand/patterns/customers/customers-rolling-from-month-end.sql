-- 2023 and 2024 by month, from the month's last day d: buyers and first date of the dates after
-- d shifted back 12 months / 4 quarters / 1 year up to d, and buyers and last date of the dates
-- from d up to before d shifted 3 months forward (a month's last day shifts to a month's last day); the windows are clipped to the date table.
WITH m AS (SELECT "Year Month" AS ym, max("Date") AS d FROM "Date" WHERE "Year" IN (2023, 2024) GROUP BY ALL),
w AS (
  SELECT ym, d,
    last_day(d - INTERVAL 12 MONTH) AS b12, last_day(d - INTERVAL 1 YEAR) AS b1y, last_day(d + INTERVAL 3 MONTH) AS f3
  FROM m),
r AS (
  SELECT ym,
    (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales s WHERE s."Order Date" > b12 AND s."Order Date" <= d) AS c12,
    (SELECT min("Date") FROM "Date" x WHERE x."Date" > b12 AND x."Date" <= d) AS s12,
    (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales s WHERE s."Order Date" > b12 AND s."Order Date" <= d) AS c4q,
    (SELECT min("Date") FROM "Date" x WHERE x."Date" > b12 AND x."Date" <= d) AS s4q,
    (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales s WHERE s."Order Date" > b1y AND s."Order Date" <= d) AS c1y,
    (SELECT min("Date") FROM "Date" x WHERE x."Date" > b1y AND x."Date" <= d) AS s1y,
    (SELECT nullif(count(DISTINCT CustomerKey), 0) FROM Sales s WHERE s."Order Date" >= d AND s."Order Date" < f3) AS n3,
    (SELECT max("Date") FROM "Date" x WHERE x."Date" >= d AND x."Date" < f3) AS e3
  FROM w)
SELECT * FROM r ORDER BY ym

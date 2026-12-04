-- March 10-20, 2024 a month back (a month-end day also takes the rest of the target month).
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE CAST("Date" AS DATE) BETWEEN DATE '2024-03-10' AND DATE '2024-03-20'),
sh AS (SELECT CAST(d - INTERVAL 1 MONTH AS DATE) AS t, d = last_day(d) AS me FROM v),
r AS (SELECT DISTINCT CAST(dd."Date" AS DATE) AS d FROM "Date" dd JOIN sh
      ON CAST(dd."Date" AS DATE) = sh.t OR (sh.me AND date_trunc('month', dd."Date") = date_trunc('month', sh.t) AND CAST(dd."Date" AS DATE) > sh.t))
SELECT nullif(count(*), 0) FROM r

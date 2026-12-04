-- 2023-12-30 .. 2023-12-31: the days of the year before the first day's and after the last day's.
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE CAST("Date" AS DATE) BETWEEN DATE '2023-12-30' AND DATE '2023-12-31'),
l AS (SELECT min(d) AS lo, max(d) AS hi FROM v),
t AS (SELECT CAST("Date" AS DATE) AS d FROM "Date")
SELECT (SELECT nullif(count(*), 0) FROM t, l WHERE year(t.d) = year(l.lo) - 1),
       (SELECT nullif(count(*), 0) FROM t, l WHERE year(t.d) = year(l.hi) + 1)

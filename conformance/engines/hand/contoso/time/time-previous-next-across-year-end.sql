-- 2023-12-30 .. 2024-01-02: the year before the first day's, the year after the last day's, the
-- day before the first and the day after the last (days in the table).
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE CAST("Date" AS DATE) BETWEEN DATE '2023-12-30' AND DATE '2024-01-02'),
l AS (SELECT min(d) AS lo, max(d) AS hi FROM v),
t AS (SELECT CAST("Date" AS DATE) AS d FROM "Date")
SELECT (SELECT nullif(count(*), 0) FROM t, l WHERE year(t.d) = year(l.lo) - 1),
       (SELECT nullif(count(*), 0) FROM t, l WHERE year(t.d) = year(l.hi) + 1),
       (SELECT max(t.d) FROM t, l WHERE t.d = l.lo - 1),
       (SELECT max(t.d) FROM t, l WHERE t.d = l.hi + 1)

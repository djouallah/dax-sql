-- February 2024: the whole years a year back, the month's end, the quarter's start, the first and
-- last visible days and the day after the last.
WITH v AS (SELECT CAST("Date" AS DATE) AS d FROM "Date" WHERE Year = 2024 AND Month = 2),
l AS (SELECT min(d) AS lo, max(d) AS hi FROM v),
t AS (SELECT CAST("Date" AS DATE) AS d FROM "Date")
SELECT (SELECT nullif(count(*), 0) FROM t, l WHERE year(t.d) BETWEEN year(l.lo) - 1 AND year(l.hi) - 1),
       (SELECT max(t.d) FROM t, l WHERE date_trunc('month', t.d) = date_trunc('month', l.hi)),
       (SELECT min(t.d) FROM t, l WHERE date_trunc('quarter', t.d) = date_trunc('quarter', l.lo)),
       (SELECT lo FROM l), (SELECT hi FROM l),
       (SELECT max(t.d) FROM t, l WHERE t.d = l.hi + 1)

-- PREVIOUSMONTH: the month before the first visible date's; NEXTMONTH / NEXTDAY / the year of PREVIOUSYEAR: from the
-- last visible date; the dates the date table has there
WITH d AS (SELECT CAST("Date" AS DATE) AS d FROM "Date"),
v AS (SELECT min(d) AS lo, max(d) AS hi FROM d WHERE d IN (DATE '2024-01-15', DATE '2024-04-15')),
pm AS (SELECT d FROM d, v WHERE year(d) * 12 + month(d) = year(lo) * 12 + month(lo) - 1),
nm AS (SELECT d FROM d, v WHERE year(d) * 12 + month(d) = year(hi) * 12 + month(hi) + 1),
py AS (SELECT d FROM d, v WHERE year(d) = year(hi) - 1),
nd AS (SELECT d FROM d, v WHERE d = hi + 1)
SELECT (SELECT min(d) FROM pm), (SELECT nullif(count(*), 0) FROM pm), (SELECT min(d) FROM nm), (SELECT nullif(count(*), 0) FROM nm),
       (SELECT nullif(count(*), 0) FROM py), (SELECT max(d) FROM nd)

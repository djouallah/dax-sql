-- row numbers of the days within each week, by the day's name and by its number
WITH d AS (SELECT DISTINCT Week, "Day Name" AS n, "Day of Week" AS dow FROM "Date"),
r AS (SELECT *, row_number() OVER (PARTITION BY Week ORDER BY lower(n), dow) AS by_name,
  row_number() OVER (PARTITION BY Week ORDER BY dow, lower(n)) AS by_wd FROM d)
SELECT Week, n, dow, by_name, by_wd FROM r WHERE Week IN (202409, 202501) ORDER BY Week, dow

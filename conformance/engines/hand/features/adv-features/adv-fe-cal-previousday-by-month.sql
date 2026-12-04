-- PREVIOUSDAY / NEXTDAY of the Gregorian calendar at month grain: the date before the month's first
-- date / after its last date, in the calendar table's sequence of dates (Date's blank row first).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Date" NULLS FIRST) AS di
           FROM (SELECT "Date", "Month" FROM "Date" UNION ALL SELECT NULL, NULL)),
m AS (SELECT "Month", min(di) AS lo, max(di) AS hi FROM d GROUP BY ALL),
r AS (
  SELECT m."Month",
    (SELECT "Date" FROM d WHERE d.di = m.lo - 1) AS prev,
    (SELECT "Date" FROM d WHERE d.di = m.hi + 1) AS next
  FROM m)
SELECT * FROM r WHERE COALESCE(prev, next) IS NOT NULL ORDER BY "Month" NULLS FIRST

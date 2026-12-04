-- Under 2025-W01, the ISO week calendar: PREVIOUSWEEK (the dates of the previous week of the calendar
-- table's sequence), NEXTWEEK's first date, PREVIOUSDAY / NEXTDAY (the date before the context's first
-- date / after its last, in the sequence of dates).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week" NULLS FIRST) AS wi, row_number() OVER (ORDER BY "Date" NULLS FIRST) AS di
           FROM (SELECT "Date", "Week" FROM "Date" UNION ALL SELECT NULL, NULL)),
c AS (SELECT min(wi) AS wi, min(di) AS lo, max(di) AS hi FROM d WHERE "Week" = 202501)
SELECT (SELECT string_agg(strftime("Date", '%Y-%m-%d'), ',' ORDER BY "Date") FROM d, c WHERE d.wi = c.wi - 1),
       (SELECT min("Date") FROM d, c WHERE d.wi = c.wi + 1),
       (SELECT min("Date") FROM d, c WHERE d.di = c.lo - 1),
       (SELECT min("Date") FROM d, c WHERE d.di = c.hi + 1)

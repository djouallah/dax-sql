-- STARTOFWEEK / ENDOFWEEK of the ISO week calendar by date, 31 December 2024 to 7 January 2025: the
-- first / last date of the date's week in the calendar table, and the sales on it.
WITH d AS (SELECT "Date", "Week" FROM "Date"),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
w AS (SELECT "Week", min("Date") AS first_d, max("Date") AS last_d FROM d GROUP BY 1),
r AS (
  SELECT x."Date", w.first_d, w.last_d,
    (SELECT amt FROM a WHERE a."Date" = w.first_d) AS start_s,
    (SELECT amt FROM a WHERE a."Date" = w.last_d) AS end_s
  FROM d x JOIN w USING ("Week") WHERE x."Date" BETWEEN DATE '2024-12-31' AND DATE '2025-01-07')
SELECT * FROM r ORDER BY "Date"

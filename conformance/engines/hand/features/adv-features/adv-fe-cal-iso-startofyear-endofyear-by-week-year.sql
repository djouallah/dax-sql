-- STARTOFYEAR / ENDOFYEAR of the ISO week calendar by week year: the first / last date of the week
-- year in the calendar table, and the sales on the first.
WITH d AS (SELECT "Date", "Week Year" FROM "Date"),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
y AS (SELECT "Week Year", min("Date") AS first_d, max("Date") AS last_d FROM d GROUP BY 1)
SELECT "Week Year", first_d, last_d, (SELECT amt FROM a WHERE a."Date" = y.first_d)
FROM y ORDER BY "Week Year"

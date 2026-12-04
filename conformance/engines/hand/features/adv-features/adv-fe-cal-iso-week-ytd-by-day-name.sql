-- By weekday under week year 2025: the ISO week year-to-date and week-to-date. The weekday (the
-- dayOfWeek unit, below the week) does not pick the last date: the to-date runs to the last date of
-- the week year the context keeps, for every weekday.
WITH d AS (SELECT "Date", "Week", "Week Year", "Day of Week", "Day Name" FROM "Date"),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
g AS (SELECT "Day of Week", "Day Name", (SELECT max("Date") FROM d WHERE "Week Year" = 2025) AS last_d, sum(amt) AS s
      FROM d LEFT JOIN a USING ("Date") WHERE "Week Year" = 2025 GROUP BY ALL),
r AS (
  SELECT g."Day of Week", g."Day Name", g.s,
    (SELECT sum(amt) FROM d l JOIN d p ON p."Week Year" = l."Week Year" AND p."Date" <= l."Date" JOIN a ON a."Date" = p."Date"
      WHERE l."Date" = g.last_d) AS ytd,
    (SELECT sum(amt) FROM d l JOIN d p ON p."Week" = l."Week" AND p."Date" <= l."Date" JOIN a ON a."Date" = p."Date"
      WHERE l."Date" = g.last_d) AS wtd
  FROM g)
SELECT * FROM r WHERE COALESCE(s, ytd, wtd) IS NOT NULL ORDER BY "Day of Week"

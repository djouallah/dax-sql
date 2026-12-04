-- TOTALWTD / DATESWTD of the ISO week calendar by date, 26 January to 28 February 2024: the dates of
-- the date's week up to it, their sales and their count.
WITH d AS (SELECT "Date", "Week" FROM "Date"),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
w AS (SELECT l."Date" AS anchor, p."Date" FROM d l JOIN d p ON p."Week" = l."Week" AND p."Date" <= l."Date"),
r AS (
  SELECT x."Date",
    (SELECT amt FROM a WHERE a."Date" = x."Date") AS s,
    (SELECT sum(amt) FROM w JOIN a USING ("Date") WHERE w.anchor = x."Date") AS wtd,
    (SELECT nullif(count(*), 0) FROM w WHERE w.anchor = x."Date") AS days
  FROM d x WHERE x."Date" BETWEEN DATE '2024-01-26' AND DATE '2024-02-28')
SELECT * FROM r WHERE COALESCE(s, wtd, days) IS NOT NULL ORDER BY "Date"

-- DATESINPERIOD of the ISO week calendar, 4 weeks back from each week's last date: the dates of the
-- calendar table after the date at the same position in the week 4 weeks before in the sequence
-- (Date's blank row first), up to that last date. The blank week's last date is BLANK, the date 0
-- (30 December 1899): the period is anchored on the calendar table's first date not before it.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week" NULLS FIRST) AS wi,
                  row_number() OVER (PARTITION BY "Week" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week" FROM "Date" UNION ALL SELECT NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
w AS (SELECT "Week", wi, max("Date") AS last_d FROM d GROUP BY ALL),
win AS (
  SELECT w.wi, p."Date"
  FROM w JOIN d l ON l."Date" = (SELECT min("Date") FROM d WHERE "Date" >= coalesce(w.last_d, DATE '1899-12-30'))
  JOIN d p ON p."Date" <= l."Date"
   AND (p.wi > l.wi - 4 OR (p.wi = l.wi - 4 AND p.pos > l.pos))),
r AS (
  SELECT w."Week",
    (SELECT sum(amt) FROM d JOIN a USING ("Date") WHERE d.wi = w.wi) AS s,
    (SELECT sum(amt) FROM win JOIN a USING ("Date") WHERE win.wi = w.wi) AS rolling,
    (SELECT nullif(count(*), 0) FROM win WHERE win.wi = w.wi) AS days
  FROM w)
SELECT * FROM r WHERE COALESCE(s, rolling, days) IS NOT NULL ORDER BY "Week" NULLS FIRST

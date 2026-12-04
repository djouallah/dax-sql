-- PREVIOUSWEEK / NEXTWEEK of the ISO week calendar by week: the whole previous / next week of the
-- calendar table's sequence (Date's blank row is a week, the first), its sales and its first date.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week" NULLS FIRST) AS wi
           FROM (SELECT "Date", "Week", "Week Name" FROM "Date" UNION ALL SELECT NULL, NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
g AS (SELECT DISTINCT "Week Name", "Week", wi FROM d),
r AS (
  SELECT g."Week Name", g."Week",
    (SELECT sum(amt) FROM d JOIN a USING ("Date") WHERE d.wi = g.wi - 1) AS prev,
    (SELECT min("Date") FROM d WHERE d.wi = g.wi - 1) AS prev_start,
    (SELECT sum(amt) FROM d JOIN a USING ("Date") WHERE d.wi = g.wi + 1) AS next,
    (SELECT min("Date") FROM d WHERE d.wi = g.wi + 1) AS next_start
  FROM g)
SELECT * FROM r WHERE prev IS NOT NULL OR prev_start IS NOT NULL OR next IS NOT NULL OR next_start IS NOT NULL
ORDER BY "Week" NULLS FIRST

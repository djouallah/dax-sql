-- PARALLELPERIOD of the ISO week calendar by date in 2025-W03: the whole previous week / previous week
-- year of the calendar table's sequence (Date's blank row first).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week" NULLS FIRST) AS wi, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi
           FROM (SELECT "Date", "Week", "Week Year" FROM "Date" UNION ALL SELECT NULL, NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
r AS (
  SELECT x."Date",
    (SELECT amt FROM a WHERE a."Date" = x."Date") AS s,
    (SELECT sum(amt) FROM d p JOIN a USING ("Date") WHERE p.wi = x.wi - 1) AS ppw,
    (SELECT sum(amt) FROM d p JOIN a USING ("Date") WHERE p.yi = x.yi - 1) AS ppy
  FROM d x WHERE x."Week" = 202503)
SELECT * FROM r WHERE COALESCE(s, ppw, ppy) IS NOT NULL ORDER BY "Date"

-- By week year and week of year, the ISO week calendar: TOTALWTD (the dates of the week of the
-- context's last date, up to it) and SAMEPERIODLASTYEAR (each date against the date at the same
-- position in the previous week year of the calendar table's sequence, Date's blank row first).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi,
                  row_number() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week Year", "Week", "Week of Year" FROM "Date" UNION ALL SELECT NULL, NULL, NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
g AS (SELECT "Week Year", "Week of Year", max("Date") AS last_d, sum(amt) AS s FROM d LEFT JOIN a USING ("Date") GROUP BY ALL),
r AS (
  SELECT g."Week Year", g."Week of Year", g.s,
    (SELECT sum(amt) FROM d l JOIN d p ON p."Week" = l."Week" AND p."Date" <= l."Date" JOIN a ON a."Date" = p."Date"
      WHERE l."Date" = g.last_d) AS wtd,
    (SELECT sum(b.amt) FROM d x JOIN d p ON p.yi = x.yi - 1 AND p.pos = x.pos JOIN a b ON b."Date" = p."Date"
      WHERE x."Week Year" IS NOT DISTINCT FROM g."Week Year" AND x."Week of Year" IS NOT DISTINCT FROM g."Week of Year") AS sply
  FROM g)
SELECT * FROM r WHERE COALESCE(s, wtd, sply) IS NOT NULL ORDER BY "Week Year" NULLS FIRST, "Week of Year" NULLS FIRST

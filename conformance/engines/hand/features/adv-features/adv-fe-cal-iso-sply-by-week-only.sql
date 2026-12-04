-- SAMEPERIODLASTYEAR of the ISO week calendar by week: each date of the week against the date at the
-- same position in the previous week year of the calendar's sequence (Date's blank row first).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi,
                  row_number() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week Year", "Week", "Week Name" FROM "Date" UNION ALL SELECT NULL, NULL, NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
r AS (
  SELECT x."Week", x."Week Name",
    sum(a.amt) AS s,
    (SELECT sum(b.amt) FROM d x2 JOIN d p ON p.yi = x2.yi - 1 AND p.pos = x2.pos JOIN a b ON b."Date" = p."Date"
      WHERE x2."Week" IS NOT DISTINCT FROM x."Week") AS py
  FROM d x LEFT JOIN a USING ("Date")
  GROUP BY x."Week", x."Week Name")
SELECT * FROM r WHERE s IS NOT NULL OR py IS NOT NULL ORDER BY "Week" NULLS FIRST

-- SAMEPERIODLASTYEAR of the ISO week calendar by date, 30 December 2024 to 5 January 2025: the date at
-- the same position in the previous week year of the calendar's sequence, its sales and itself.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi,
                  row_number() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week Year" FROM "Date" UNION ALL SELECT NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
r AS (
  SELECT x."Date",
    (SELECT amt FROM a WHERE a."Date" = x."Date") AS s,
    (SELECT sum(amt) FROM d p JOIN a USING ("Date") WHERE p.yi = x.yi - 1 AND p.pos = x.pos) AS py,
    (SELECT min(p."Date") FROM d p WHERE p.yi = x.yi - 1 AND p.pos = x.pos) AS pd
  FROM d x WHERE x."Date" BETWEEN DATE '2024-12-30' AND DATE '2025-01-05')
SELECT * FROM r WHERE s IS NOT NULL OR py IS NOT NULL OR pd IS NOT NULL ORDER BY "Date"

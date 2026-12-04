-- By week year, the ISO week calendar: SAMEPERIODLASTYEAR (each date against the date at the same
-- position in the previous week year of the sequence), PREVIOUSYEAR and NEXTYEAR (the whole previous /
-- next week year of the sequence). Date's blank row is a period, the first of the sequence.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi,
                  row_number() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Week Year" FROM "Date" UNION ALL SELECT NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
y AS (SELECT d.yi, sum(a.amt) AS amt FROM d JOIN a USING ("Date") GROUP BY 1),
g AS (SELECT DISTINCT "Week Year", yi FROM d),
r AS (
  SELECT g."Week Year",
    (SELECT amt FROM y WHERE y.yi = g.yi) AS s,
    (SELECT sum(b.amt) FROM d x JOIN d p ON p.yi = x.yi - 1 AND p.pos = x.pos JOIN a b ON b."Date" = p."Date"
      WHERE x.yi = g.yi) AS sply,
    (SELECT amt FROM y WHERE y.yi = g.yi - 1) AS prevy,
    (SELECT amt FROM y WHERE y.yi = g.yi + 1) AS nexty
  FROM g)
SELECT * FROM r WHERE COALESCE(s, sply, prevy, nexty) IS NOT NULL ORDER BY "Week Year" NULLS FIRST

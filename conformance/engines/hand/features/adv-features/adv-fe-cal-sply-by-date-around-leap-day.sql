-- SAMEPERIODLASTYEAR of the Gregorian calendar by date: the previous year of the calendar's sequence,
-- the date at the same position in it (the n-th date of the year in the calendar table against the
-- n-th date of the previous year).
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Year" NULLS FIRST) AS yi,
                  row_number() OVER (PARTITION BY "Year" ORDER BY "Date") AS pos
           FROM (SELECT "Date", "Year" FROM "Date" UNION ALL SELECT NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
py AS (SELECT x."Date", p."Date" AS pd FROM d x JOIN d p ON p.yi = x.yi - 1 AND p.pos = x.pos),
r AS (
  SELECT x."Date",
    (SELECT amt FROM a WHERE a."Date" = x."Date") AS s,
    (SELECT sum(amt) FROM a JOIN py ON a."Date" = py.pd WHERE py."Date" = x."Date") AS p,
    (SELECT string_agg(strftime(pd, '%m-%d'), ',' ORDER BY pd) FROM py WHERE py."Date" = x."Date") AS pdates
  FROM d x WHERE x."Date" BETWEEN DATE '2025-02-24' AND DATE '2025-03-02')
SELECT * FROM r WHERE s IS NOT NULL OR p IS NOT NULL OR pdates IS NOT NULL ORDER BY "Date"

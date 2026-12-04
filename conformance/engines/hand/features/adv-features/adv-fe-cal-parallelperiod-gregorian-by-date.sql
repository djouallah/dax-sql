-- PARALLELPERIOD a month back by date: the whole previous month of the calendar's sequence (its
-- sales and its dates), for each date from 30 December 2024 to 3 January 2025.
WITH d AS (SELECT *, dense_rank() OVER (ORDER BY "Month" NULLS FIRST) AS mi
           FROM (SELECT "Date", "Month" FROM "Date" UNION ALL SELECT NULL, NULL)),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
r AS (
  SELECT x."Date",
    (SELECT amt FROM a WHERE a."Date" = x."Date") AS s,
    (SELECT sum(amt) FROM a JOIN d USING ("Date") WHERE d.mi = x.mi - 1) AS pp,
    (SELECT nullif(count(*), 0) FROM d WHERE d.mi = x.mi - 1) AS days
  FROM d x WHERE x."Date" BETWEEN DATE '2024-12-30' AND DATE '2025-01-03')
SELECT * FROM r WHERE s IS NOT NULL OR pp IS NOT NULL OR days IS NOT NULL ORDER BY "Date"

-- By year: sales, all sales (CROSSFILTER NONE ignores the year) and the share. The blank Date row
-- (Direct Lake) is a year too: no sales of its own, but all sales ignoring the date.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION ALL SELECT NULL),
     sal AS (
  SELECT d."Year", SUM(s.Quantity * s."Net Price") AS v
  FROM Sales s LEFT JOIN "Date" d ON d."Date" = s."Order Date" GROUP BY ALL),
     tot AS (SELECT SUM(Quantity * "Net Price") AS t FROM Sales)
SELECT y."Year", sal.v, tot.t, sal.v / NULLIF(tot.t, 0)
FROM years y LEFT JOIN sal ON sal."Year" IS NOT DISTINCT FROM y."Year" CROSS JOIN tot
ORDER BY y."Year" NULLS FIRST

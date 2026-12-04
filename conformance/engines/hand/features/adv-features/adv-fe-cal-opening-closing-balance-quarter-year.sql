-- OPENINGBALANCEQUARTER/YEAR: the sales on the last date of the previous quarter/year of the
-- calendar's sequence; CLOSINGBALANCEQUARTER/YEAR: on the last date of the quarter/year. Date's blank
-- row is a period, the first of each sequence.
WITH dd AS (SELECT "Date", "Year", "Quarter", "Quarter Name" FROM "Date" UNION ALL SELECT NULL, NULL, NULL, NULL),
d AS (SELECT *, dense_rank() OVER (ORDER BY "Quarter" NULLS FIRST) AS qi, dense_rank() OVER (ORDER BY "Year" NULLS FIRST) AS yi FROM dd),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
ql AS (SELECT qi, max("Date") AS last_d FROM d GROUP BY qi),
yl AS (SELECT yi, max("Date") AS last_d FROM d GROUP BY yi),
g AS (SELECT DISTINCT "Quarter Name", "Quarter", qi, yi FROM d),
r AS (
  SELECT g."Quarter Name", g."Quarter",
    (SELECT amt FROM a JOIN ql ON a."Date" = ql.last_d WHERE ql.qi = g.qi - 1) AS oq,
    (SELECT amt FROM a JOIN ql ON a."Date" = ql.last_d WHERE ql.qi = g.qi) AS cq,
    (SELECT amt FROM a JOIN yl ON a."Date" = yl.last_d WHERE yl.yi = g.yi - 1) AS oy,
    (SELECT amt FROM a JOIN yl ON a."Date" = yl.last_d WHERE yl.yi = g.yi) AS cy
  FROM g)
SELECT * FROM r WHERE COALESCE(oq, cq, oy, cy) IS NOT NULL
ORDER BY "Quarter" NULLS FIRST

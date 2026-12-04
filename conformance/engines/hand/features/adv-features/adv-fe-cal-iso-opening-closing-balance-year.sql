-- OPENINGBALANCEYEAR / CLOSINGBALANCEYEAR of the ISO week calendar: the quantity on the last date of
-- the previous week year of the sequence / of the week year. Date's blank row is a period, the first.
WITH dd AS (SELECT "Date", "Week Year", "Week" FROM "Date" UNION ALL SELECT NULL, NULL, NULL),
d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi FROM dd),
q AS (SELECT "Date", sum(Quantity) AS qty FROM Sales GROUP BY 1),
yl AS (SELECT yi, max("Date") AS last_d FROM d GROUP BY yi),
g AS (SELECT DISTINCT "Week Year", yi FROM d),
r AS (
  SELECT g."Week Year",
    (SELECT qty FROM q JOIN yl ON q."Date" = yl.last_d WHERE yl.yi = g.yi - 1) AS o,
    (SELECT qty FROM q JOIN yl ON q."Date" = yl.last_d WHERE yl.yi = g.yi) AS c
  FROM g)
SELECT * FROM r WHERE COALESCE(o, c) IS NOT NULL ORDER BY "Week Year" NULLS FIRST;

WITH dd AS (SELECT "Date", "Week Year", "Week" FROM "Date" UNION ALL SELECT NULL, NULL, NULL),
d AS (SELECT *, dense_rank() OVER (ORDER BY "Week Year" NULLS FIRST) AS yi FROM dd),
q AS (SELECT "Date", sum(Quantity) AS qty FROM Sales GROUP BY 1),
yl AS (SELECT yi, max("Date") AS last_d FROM d GROUP BY yi),
g AS (SELECT DISTINCT "Week", yi FROM d),
r AS (
  SELECT g."Week",
    (SELECT qty FROM q JOIN yl ON q."Date" = yl.last_d WHERE yl.yi = g.yi - 1) AS o,
    (SELECT qty FROM q JOIN yl ON q."Date" = yl.last_d WHERE yl.yi = g.yi) AS c
  FROM g)
SELECT * FROM r WHERE COALESCE(o, c) IS NOT NULL ORDER BY "Week" NULLS FIRST

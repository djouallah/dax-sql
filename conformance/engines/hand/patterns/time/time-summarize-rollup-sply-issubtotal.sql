-- The year-quarter pairs Sales holds, rolled up to years and the total: sales, the same period a
-- year before, and which level each row is. SUMMARIZE evaluates each row over its group's Sales
-- rows: the dates it sees are those Sales holds, and the year before's sales must be among the
-- group's rows too, so only the total (all rows) has any.
WITH amt AS (SELECT d.Year AS y, d.Quarter AS q, s."Order Date" AS dt, s.Quantity * s."Net Price" AS a
             FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
grp AS (SELECT y, q, grouping(y) = 1 AS ty, grouping(q) = 1 AS tq FROM amt GROUP BY ROLLUP (y, q)),
g AS (SELECT grp.*,
  (SELECT sum(a) FROM amt WHERE (ty OR amt.y = grp.y) AND (tq OR amt.q = grp.q)) AS sales,
  (SELECT sum(a) FROM amt WHERE (ty OR amt.y = grp.y) AND (tq OR amt.q = grp.q) AND amt.dt IN (
     SELECT (x.dt - INTERVAL 1 YEAR)::DATE FROM amt x WHERE (ty OR x.y = grp.y) AND (tq OR x.q = grp.q))) AS sply
  FROM grp)
SELECT y, q, sales, sply, ty, tq FROM g ORDER BY y NULLS FIRST, q NULLS FIRST

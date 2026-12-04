-- Year > quarter with year subtotals and the total: sales, the sales of the same dates a year before
-- (DATEADD, shifted dates kept in the Date table), and the year-over-year change when both exist.
WITH grp AS (SELECT Year AS y, Quarter AS q, grouping(Year) = 1 AS ty, grouping(Quarter) = 1 AS tq
             FROM "Date" GROUP BY ROLLUP (Year, Quarter)),
amt AS (SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS a FROM Sales s),
g AS (SELECT grp.*,
  (SELECT sum(a) FROM amt JOIN "Date" d ON d."Date" = amt.dt WHERE (ty OR d.Year = grp.y) AND (tq OR d.Quarter = grp.q)) AS sales,
  (SELECT sum(a) FROM amt WHERE amt.dt IN (
     SELECT (d."Date" - INTERVAL 1 YEAR)::DATE FROM "Date" d WHERE (ty OR d.Year = grp.y) AND (tq OR d.Quarter = grp.q))) AS py
  FROM grp)
SELECT y, q, ty, tq, sales, py,
  CASE WHEN sales IS NOT NULL AND py IS NOT NULL AND py <> 0 THEN (sales - py) / py END
FROM g WHERE sales IS NOT NULL OR py IS NOT NULL
ORDER BY ty, y, tq, q

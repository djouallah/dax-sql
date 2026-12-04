-- Year and quarter as two independent subtotal axes: sales, calendar YTD and fiscal (6/30) YTD up
-- to the last date of each cell.
WITH ys AS (SELECT DISTINCT Year AS y, false AS ty FROM "Date" UNION ALL SELECT NULL, true),
qs AS (SELECT DISTINCT Quarter AS q, false AS tq FROM "Date" UNION ALL SELECT NULL, true),
cell AS (SELECT y, ty, q, tq,
  (SELECT max("Date") FROM "Date" d WHERE (ty OR d.Year = y) AND (tq OR d.Quarter = q)) AS last
  FROM ys CROSS JOIN qs),
amt AS (SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS a FROM Sales s),
g AS (SELECT y, q, ty, tq,
  (SELECT sum(a) FROM amt JOIN "Date" d ON d."Date" = amt.dt WHERE (ty OR d.Year = y) AND (tq OR d.Quarter = q)) AS sales,
  (SELECT sum(a) FROM amt WHERE dt BETWEEN date_trunc('year', last)::DATE AND last) AS ytd,
  (SELECT sum(a) FROM amt WHERE dt BETWEEN make_date(CASE WHEN month(last) > 6 THEN year(last) ELSE year(last) - 1 END, 7, 1) AND last) AS fytd
  FROM cell WHERE last IS NOT NULL)
SELECT y, q, ty, tq, sales, ytd, fytd FROM g
WHERE sales IS NOT NULL OR ytd IS NOT NULL OR fytd IS NOT NULL
ORDER BY ty, y, tq, q

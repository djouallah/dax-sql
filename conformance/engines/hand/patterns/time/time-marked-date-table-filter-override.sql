-- By year (and the Date table's blank row): sales; sales from April 2023 on, which a filter on the
-- marked date table's Date column takes over every year; and the same kept within the year.
WITH amt AS (SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS a FROM Sales s),
yrs AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
g AS (SELECT y.Year,
  (SELECT sum(a) FROM amt JOIN "Date" d ON d."Date" = amt.dt WHERE d.Year = y.Year) AS sales,
  (SELECT sum(a) FROM amt WHERE dt >= DATE '2023-04-01') AS from_apr,
  (SELECT sum(a) FROM amt JOIN "Date" d ON d."Date" = amt.dt WHERE d.Year = y.Year AND dt >= DATE '2023-04-01') AS keep
  FROM yrs y)
SELECT * FROM g WHERE sales IS NOT NULL OR from_apr IS NOT NULL OR keep IS NOT NULL
ORDER BY Year NULLS FIRST

-- By fiscal year (6/30): sales, next fiscal year's sales and its days in the Date table.
WITH fy AS (SELECT DISTINCT "Fiscal Year" AS f FROM "Date"),
amt AS (SELECT d."Fiscal Year" AS f, s.Quantity * s."Net Price" AS a FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
g AS (SELECT fy.f,
  (SELECT sum(a) FROM amt WHERE amt.f = fy.f) AS sales,
  (SELECT sum(a) FROM amt WHERE amt.f = fy.f + 1) AS nsales,
  (SELECT nullif(count(*), 0) FROM "Date" d WHERE d."Fiscal Year" = fy.f + 1) AS ndays
  FROM fy)
SELECT * FROM g WHERE sales IS NOT NULL OR nsales IS NOT NULL OR ndays IS NOT NULL ORDER BY f

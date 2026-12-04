-- By fiscal year (6/30): sales and the previous fiscal year's sales.
WITH fy AS (SELECT DISTINCT "Fiscal Year" AS f FROM "Date"),
amt AS (SELECT d."Fiscal Year" AS f, s.Quantity * s."Net Price" AS a FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
g AS (SELECT fy.f, (SELECT sum(a) FROM amt WHERE amt.f = fy.f) AS sales,
                   (SELECT sum(a) FROM amt WHERE amt.f = fy.f - 1) AS psales FROM fy)
SELECT * FROM g WHERE sales IS NOT NULL OR psales IS NOT NULL ORDER BY f

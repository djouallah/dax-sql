-- February 2024 day by day: days, sales, and the same day a year before (February 29 onto the 28th).
WITH days AS (SELECT "Date" AS dt FROM "Date" WHERE YearMonth = 202402),
amt AS (SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS a FROM Sales s)
SELECT days.dt, 1 AS n,
  (SELECT sum(a) FROM amt WHERE amt.dt = days.dt) AS sales,
  (SELECT sum(a) FROM amt WHERE amt.dt = (days.dt - INTERVAL 1 YEAR)::DATE) AS sply
FROM days ORDER BY days.dt

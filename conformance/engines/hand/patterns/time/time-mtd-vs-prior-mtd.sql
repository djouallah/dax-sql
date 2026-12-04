-- January 2024 day by day: month to date, and the prior month's month to date (same days in December).
WITH days AS (SELECT "Date" AS dt FROM "Date" WHERE YearMonth = 202401),
amt AS (SELECT s."Order Date" AS dt, s.Quantity * s."Net Price" AS a FROM Sales s),
g AS (SELECT days.dt,
  (SELECT sum(a) FROM amt WHERE amt.dt BETWEEN date_trunc('month', days.dt)::DATE AND days.dt) AS mtd,
  (SELECT sum(a) FROM amt WHERE amt.dt BETWEEN (date_trunc('month', days.dt) - INTERVAL 1 MONTH)::DATE
                                         AND (days.dt - INTERVAL 1 MONTH)::DATE) AS pmtd
  FROM days)
SELECT * FROM g WHERE mtd IS NOT NULL OR pmtd IS NOT NULL ORDER BY dt

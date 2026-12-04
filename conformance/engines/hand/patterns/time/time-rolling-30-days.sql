-- December 2024 day by day: sales over the 30 days ending on the day.
WITH days AS (SELECT "Date" AS dt FROM "Date" WHERE YearMonth = 202412),
g AS (SELECT days.dt, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s
                       WHERE s."Order Date" BETWEEN days.dt - 29 AND days.dt) AS r FROM days)
SELECT * FROM g WHERE r IS NOT NULL ORDER BY dt

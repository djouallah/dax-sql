-- 2024 by month: the last day of the month with sales, and the sales of that day.
WITH ds AS (SELECT d."Year Month" AS ym, d."Date" AS dt, sum(s.Quantity * s."Net Price") AS amt
            FROM "Date" d JOIN Sales s ON s."Order Date" = d."Date" WHERE d.Year = 2024 GROUP BY 1, 2),
last AS (SELECT ym, max(dt) AS dt FROM ds GROUP BY ym)
SELECT last.ym, last.dt, ds.amt FROM last JOIN ds USING (ym, dt)
ORDER BY last.ym

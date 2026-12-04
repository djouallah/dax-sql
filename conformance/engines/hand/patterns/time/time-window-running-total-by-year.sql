-- By year and month: sales, and the running total from the year's first month.
WITH ms AS (SELECT DISTINCT Year AS y, Month AS m FROM "Date"),
ps AS (SELECT ms.*, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s
                     WHERE year(s."Order Date") = ms.y AND month(s."Order Date") = ms.m) AS sales FROM ms),
g AS (SELECT y, m, sales, sum(sales) OVER (PARTITION BY y ORDER BY m ROWS UNBOUNDED PRECEDING) AS run FROM ps)
SELECT * FROM g WHERE sales IS NOT NULL OR run IS NOT NULL ORDER BY y, m

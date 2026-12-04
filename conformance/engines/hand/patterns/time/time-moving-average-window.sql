-- 2024 by month: sales and the average over the month and the two before it among 2024's months.
WITH m AS (SELECT DISTINCT "Year Month" AS ym FROM "Date" WHERE Year = 2024),
ms AS (SELECT m.ym, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
                     WHERE d."Year Month" = m.ym) AS sales FROM m),
g AS (SELECT ym, sales, avg(sales) OVER (ORDER BY ym ROWS BETWEEN 2 PRECEDING AND CURRENT ROW) AS wavg FROM ms)
SELECT * FROM g WHERE sales IS NOT NULL OR wavg IS NOT NULL ORDER BY ym

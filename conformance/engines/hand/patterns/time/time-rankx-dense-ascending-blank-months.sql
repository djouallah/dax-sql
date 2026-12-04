-- One product by month (every Year Month value, the Date table's blank row included): sales, and its
-- rank ascending among all months' sales (a blank counts as 0), dense and skip.
WITH m AS (SELECT DISTINCT "Year Month" AS ym FROM "Date" UNION ALL SELECT NULL),
ms AS (SELECT m.ym, (SELECT sum(s.Quantity * s."Net Price") FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"
                     JOIN Product p USING (ProductKey) WHERE p.Product = 'Touring Bike C' AND d."Year Month" = m.ym) AS sales FROM m),
r AS (SELECT ym, sales, dense_rank() OVER (ORDER BY coalesce(sales, 0)) AS dr, rank() OVER (ORDER BY coalesce(sales, 0)) AS sr FROM ms)
SELECT ym, sales, dr, sr FROM r ORDER BY ym NULLS FIRST

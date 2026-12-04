-- By year of sales, over the products sold in the year: x, the measure, reaches every date (each
-- product's on-hand at its last inventory date); n, the year's sale dates per product; l, each
-- product's on-hand at the year's last sale date.
WITH s AS (SELECT s.*, d.Year FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date"),
yp AS (SELECT DISTINCT Year, ProductKey FROM s),
yd AS (SELECT DISTINCT Year, "Order Date" AS dt FROM s),
-- x (the measure, its own transition): per product, its last inventory date of all dates
x AS (
  SELECT yp.Year, yp.ProductKey,
    (SELECT SUM(i."On Hand") FROM Inventory i WHERE i.ProductKey = yp.ProductKey AND i."Date" = (
       SELECT MAX(j."Date") FROM Inventory j WHERE j.ProductKey = yp.ProductKey)) AS x,
    (SELECT count(*) FROM yd WHERE yd.Year = yp.Year) AS n,
    (SELECT SUM(i."On Hand") FROM Inventory i WHERE i.ProductKey = yp.ProductKey AND i."Date" = (SELECT MAX(dt) FROM yd WHERE yd.Year = yp.Year)) AS l
  FROM yp)
SELECT Year, SUM(x), SUM(n), SUM(l) FROM x GROUP BY Year

-- Per brand and year: stock on the brand's last snapshot date in the year, the sum of each
-- product's own last snapshot in the year, and the snapshot count.
WITH inv AS (SELECT i.*, p.Brand, year(i."Date") AS Year FROM Inventory i JOIN Product p USING (ProductKey)),
b AS (SELECT DISTINCT Brand FROM Product), y AS (SELECT DISTINCT Year FROM "Date"),
pl AS (SELECT Brand, Year, ProductKey, arg_max("On Hand", "Date") AS last FROM inv GROUP BY ALL),
r AS (SELECT b.Brand, y.Year,
  (SELECT sum("On Hand") FROM inv WHERE inv.Brand = b.Brand AND inv.Year = y.Year
     AND "Date" = (SELECT max("Date") FROM inv i2 WHERE i2.Brand = b.Brand AND i2.Year = y.Year)) AS st,
  (SELECT sum(last) FROM pl WHERE pl.Brand = b.Brand AND pl.Year = y.Year) AS pp,
  (SELECT NULLIF(count(*), 0) FROM inv WHERE inv.Brand = b.Brand AND inv.Year = y.Year) AS n
  FROM b CROSS JOIN y)
SELECT * FROM r WHERE st IS NOT NULL OR pp IS NOT NULL OR n IS NOT NULL ORDER BY Brand, Year

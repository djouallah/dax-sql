-- the Europe role: Region filters Country, Store and Sales (no blank rows survive the security);
-- by store and Adjust item, for 2024: Current and YTD on the order date, Shipped on the ship date
WITH st AS (
  SELECT s.StoreKey, s.Store FROM Store s JOIN Country c ON c.CountryKey = s.CountryKey
  JOIN Region r ON r.RegionKey = c.RegionKey WHERE r.Region = 'Europe'),
items AS (SELECT * FROM (VALUES ('Current', 0), ('YTD', 2), ('Shipped', 3)) v(item, ord)),
x AS (
  SELECT st.Store, i.item, i.ord, f.Quantity, f.Quantity * f."Unit Price" AS amt
  FROM Sales f JOIN st ON st.StoreKey = f.StoreKey CROSS JOIN items i
  WHERE year(CASE WHEN i.item = 'Shipped' THEN f."Ship Date" ELSE f."Order Date" END) = 2024
    AND (CASE WHEN i.item = 'Shipped' THEN f."Ship Date" ELSE f."Order Date" END) IN (SELECT "Date" FROM "Date"))
SELECT Store, item, ord, SUM(amt), SUM(Quantity)
FROM x GROUP BY Store, item, ord
ORDER BY Store, ord

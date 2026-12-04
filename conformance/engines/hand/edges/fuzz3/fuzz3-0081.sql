-- Europe role: Region filters Country, Store and Sales (no blank rows survive the security).
-- SUMMARIZECOLUMNS('Adjust'[Adjust], MAX(Sales[Unit Price])): the calculation items change only
-- measure references, so every item has the same max unit price of the Sales rows the role sees.
WITH items AS (SELECT * FROM (VALUES ('Current'), ('PY'), ('YTD'), ('Shipped'), ('Per Customer')) v(item)),
m AS (
  SELECT max(f."Unit Price") AS m0
  FROM Sales f JOIN Store st ON st."StoreKey" = f."StoreKey"
  JOIN Country c ON c."CountryKey" = st."CountryKey" JOIN Region r ON r."RegionKey" = c."RegionKey"
  WHERE r."Region" = 'Europe'
)
SELECT i.item, m.m0 FROM items i, m WHERE m.m0 IS NOT NULL

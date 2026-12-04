-- Europe role: Region filters Country, Store and Sales (no blank rows survive the security).
-- SUMMARIZE(Sales, Product[Product], Store[Store], m0): INDEX(1, ALL(Region[Region])) is Europe,
-- the only region the role sees; it replaces only the Region[Region] filter, so the group's own
-- Sales rows remain: the average unit price of the group's rows.
WITH s AS (
  SELECT p."Product" AS product, st."Store" AS store, f."Unit Price" AS price
  FROM Sales f
  JOIN Store st ON st."StoreKey" = f."StoreKey"
  JOIN Country c ON c."CountryKey" = st."CountryKey"
  JOIN Region r ON r."RegionKey" = c."RegionKey"
  LEFT JOIN Product p ON p."ProductKey" = f."ProductKey"
  WHERE r."Region" = 'Europe'
)
SELECT product, store, avg(price) AS m0 FROM s GROUP BY ALL

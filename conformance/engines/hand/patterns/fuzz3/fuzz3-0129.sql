-- [Stock On Hand] with no filter: the On Hand of the last date (of the Date table) that has inventory rows.
WITH last AS (
  SELECT max(i."Date") AS d FROM Inventory i WHERE i."Date" IN (SELECT "Date" FROM "Date")
)
SELECT (SELECT sum(i."On Hand") FROM Inventory i, last WHERE i."Date" = last.d) AS m0

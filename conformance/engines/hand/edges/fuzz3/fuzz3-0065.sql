-- ADDCOLUMNS(VALUES(Store[Store]), TOTALYTD(SUM(Sales[Unit Price]), Date[Date])): VALUES has the
-- blank row (Store is on the one side of Sales and Target). TOTALYTD is a CALCULATE: the store's row
-- becomes a filter; DATESYTD over every date: Jan 1 of the last date's year to the last date.
WITH ytd AS (
  SELECT make_date(year(max("Date")), 1, 1) AS d0, max("Date") AS d1 FROM "Date"
),
s AS (
  SELECT st."Store" AS store, f."Unit Price" AS price
  FROM Sales f
  LEFT JOIN Store st ON st."StoreKey" = f."StoreKey"
  JOIN "Date" d ON d."Date" = f."Order Date", ytd
  WHERE d."Date" BETWEEN ytd.d0 AND ytd.d1
),
v AS (SELECT "Store" AS store FROM Store UNION SELECT NULL)
SELECT v.store, (SELECT sum(price) FROM s WHERE s.store IS NOT DISTINCT FROM v.store) AS m0
FROM v

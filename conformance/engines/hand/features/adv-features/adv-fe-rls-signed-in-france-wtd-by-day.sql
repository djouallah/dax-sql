-- Signed In France: week 202501 by date, week-to-date and week-year-to-date
WITH st AS (SELECT StoreKey FROM Store WHERE lower(Country) = 'france'),
s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM(Amount) AS amt FROM Sales JOIN st USING (StoreKey) GROUP BY ALL) x USING ("Date")),
r AS (SELECT a."Date", a.amt AS sales,
  (SELECT SUM(amt) FROM s WHERE s."Week" = a."Week" AND s."Date" <= a."Date") AS wtd,
  (SELECT SUM(amt) FROM s WHERE s."Week Year" = a."Week Year" AND s."Date" <= a."Date") AS wytd
  FROM s a WHERE a."Week" = 202501)
SELECT * FROM r WHERE COALESCE(sales, wtd, wytd) IS NOT NULL ORDER BY "Date"

-- Access Lookup: the stores of the countries mapped to 'everyone'; YTD to the month's last date
WITH st AS (SELECT StoreKey FROM Store WHERE Country IN (SELECT Country FROM Access WHERE UPN = 'everyone')),
s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM(Amount) AS amt FROM Sales JOIN st USING (StoreKey) GROUP BY ALL) x USING ("Date")),
g AS (SELECT "Year", "Month Name", "Month Number", SUM(amt) AS sales, MAX("Date") AS maxd FROM s GROUP BY ALL),
r AS (SELECT "Year", "Month Name", "Month Number", sales,
  (SELECT SUM(amt) FROM s WHERE s."Year" = g."Year" AND s."Date" <= g.maxd) AS ytd FROM g)
SELECT * FROM r WHERE COALESCE(sales, ytd) IS NOT NULL ORDER BY "Year", "Month Number"

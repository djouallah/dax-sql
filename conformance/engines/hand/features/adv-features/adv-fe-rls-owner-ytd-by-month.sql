-- Owner ('*' stores) by month: YTD and QTD to the month's last date, PY the same month a year before
WITH st AS (SELECT StoreKey FROM Store WHERE "Owner UPN" = '*'),
s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM(Amount) AS amt FROM Sales JOIN st USING (StoreKey) GROUP BY ALL) x USING ("Date")),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
g AS (SELECT "Month", ANY_VALUE("Year") AS yr, ANY_VALUE("Month Number") AS mn, SUM(amt) AS sales, MAX("Date") AS maxd FROM s GROUP BY ALL),
r AS (SELECT g."Month", g.sales,
  (SELECT SUM(amt) FROM s WHERE s."Year" = g.yr AND s."Date" <= g.maxd) AS ytd,
  (SELECT SUM(amt) FROM s WHERE s."Quarter" = (SELECT "Quarter" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS qtd,
  (SELECT SUM(amt) FROM s WHERE s."Year" = y.prev AND s."Month Number" = g.mn) AS py
  FROM g JOIN y ON y."Year" = g.yr)
SELECT * FROM r WHERE COALESCE(sales, ytd, qtd, py) IS NOT NULL ORDER BY "Month"

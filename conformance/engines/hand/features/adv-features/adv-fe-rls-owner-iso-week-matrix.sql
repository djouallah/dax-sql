-- Owner ('*' stores): Week Year > Week; Week YTD to the last date in context within its week year;
-- PW each week in context moved one week back in the calendar's week order
WITH st AS (SELECT StoreKey FROM Store WHERE "Owner UPN" = '*'),
s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM(Amount) AS amt FROM Sales JOIN st USING (StoreKey) GROUP BY ALL) x USING ("Date")),
wk AS (SELECT "Week", LAG("Week") OVER (ORDER BY "Week") AS prev FROM (SELECT DISTINCT "Week" FROM "Date")),
g AS (SELECT "Week Year", "Week", grouping("Week Year") = 1 AS ty, grouping("Week") = 1 AS tw, SUM(amt) AS sales,
        MAX("Date") AS maxd, list(DISTINCT "Week") AS weeks
      FROM s GROUP BY ROLLUP ("Week Year", "Week")),
r AS (SELECT "Week Year", "Week", ty, tw, sales,
  (SELECT SUM(amt) FROM s WHERE s."Week Year" = (SELECT "Week Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS wytd,
  (SELECT SUM(amt) FROM s WHERE s."Week" IN (SELECT prev FROM wk WHERE list_contains(g.weeks, wk."Week"))) AS pw
  FROM g)
SELECT * FROM r WHERE COALESCE(sales, wytd, pw) IS NOT NULL
ORDER BY ty DESC, "Week Year", tw DESC, "Week"

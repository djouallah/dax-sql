-- Week Year > (Week Name, Week) with the blank row of Date (the level label is never blank);
-- the previous week is the week before the first week in context, in the calendar's week order;
-- Week YTD runs from the start of the week year of the last date in context to that date
WITH d AS (SELECT "Date", "Week Year", "Week", "Week Name" FROM "Date" UNION ALL SELECT NULL, NULL, NULL, NULL),
s AS (SELECT d.*, x.amt FROM d LEFT JOIN (SELECT "Date", SUM(Amount) AS amt FROM Sales GROUP BY ALL) x USING ("Date")),
wk AS (SELECT "Week", LAG("Week") OVER (ORDER BY "Week") AS prev FROM (SELECT DISTINCT "Week" FROM "Date")),
g AS (SELECT "Week Year", "Week Name", "Week", grouping("Week Year") = 1 AS ty, grouping("Week Name") = 1 AS tw,
        SUM(amt) AS sales, MIN("Week") AS firstw, MAX("Date") AS maxd, COUNT("Date") AS n
      FROM s GROUP BY ROLLUP ("Week Year", ("Week Name", "Week")))
SELECT g."Week Year", g."Week Name", g."Week", g.ty, g.tw,
  CASE WHEN NOT g.tw THEN 'Week' WHEN NOT g.ty THEN 'Week Year' ELSE 'Total' END AS level,
  g.sales,
  (SELECT SUM(amt) FROM s WHERE s."Week" = (SELECT prev FROM wk WHERE wk."Week" = g.firstw)) AS pw,
  (SELECT SUM(amt) FROM s WHERE s."Week Year" = (SELECT "Week Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS wytd
FROM g
ORDER BY g.ty DESC, g."Week Year" IS NOT NULL, g."Week Year", g.tw DESC, g."Week" IS NOT NULL, g."Week"

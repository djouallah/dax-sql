WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
g AS (SELECT "Year", "Day of Month", SUM(amt) AS sales, MAX("Date") AS maxd FROM s WHERE "Month Number" = 2 GROUP BY ALL),
r AS (
  SELECT g."Year", g."Day of Month", g.sales,
    (SELECT SUM(amt) FROM s WHERE s."Month" = (SELECT "Month" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS mtd,
    (SELECT SUM(amt) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS ytd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, mtd, ytd) IS NOT NULL ORDER BY "Year", "Day of Month"

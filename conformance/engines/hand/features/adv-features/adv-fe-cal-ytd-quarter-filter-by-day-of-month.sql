WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
g AS (SELECT "Month", "Day of Month", SUM(amt) AS sales, MAX("Date") AS maxd FROM s WHERE "Day of Month" IN (1, 2, 3) GROUP BY ALL),
r AS (
  SELECT g."Month", g."Day of Month", g.sales,
    (SELECT SUM(amt) FROM s WHERE s."Month" = (SELECT "Month" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS mtd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, mtd) IS NOT NULL ORDER BY "Month", "Day of Month"

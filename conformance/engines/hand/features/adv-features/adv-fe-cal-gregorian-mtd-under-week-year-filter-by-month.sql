WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
f AS (SELECT * FROM "Date" WHERE "Week Year" = 2025),
g AS (SELECT "Month", MAX("Date") AS maxd FROM f GROUP BY ALL),
r AS (
  SELECT g."Month",
    (SELECT SUM(amt) FROM s JOIN f USING ("Date") WHERE f."Month" = g."Month") AS sales,
    (SELECT SUM(amt) FROM s JOIN f USING ("Date") WHERE f."Month" = g."Month" AND f."Date" <= g.maxd) AS mtd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, mtd) IS NOT NULL ORDER BY "Month"

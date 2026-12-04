-- the Gregorian calendar's functions clear the Working Day filter; grouped by Month they work on whole months:
-- YTD the year's months up to this one, MTD the whole month
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
g AS (SELECT DISTINCT "Year", "Month" FROM "Date" WHERE "Working Day"),
r AS (
  SELECT g."Month",
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Month" = g."Month" AND x."Working Day") AS sales,
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Year" = g."Year" AND x."Month" <= g."Month") AS ytd,
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Month" = g."Month") AS mtd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, ytd, mtd) IS NOT NULL ORDER BY "Month"

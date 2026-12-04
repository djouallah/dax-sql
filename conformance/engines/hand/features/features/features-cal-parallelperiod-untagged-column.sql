WITH wy AS (SELECT "Week Year", LAG("Week Year") OVER (ORDER BY "Week Year") AS prev FROM (SELECT DISTINCT "Week Year" FROM "Date")),
s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
d AS (SELECT * FROM "Date" WHERE "Day of Month" IN (1, 2, 3)),
r AS (
  SELECT wy."Week Year",
    (SELECT SUM(amt) FROM d JOIN s USING ("Date") WHERE d."Week Year" = wy."Week Year") AS sales,
    (SELECT SUM(amt) FROM "Date" a JOIN s USING ("Date") WHERE a."Week Year" = wy.prev) AS pp
  FROM wy WHERE wy."Week Year" IN (SELECT "Week Year" FROM d)
)
SELECT * FROM r WHERE COALESCE(sales, pp) IS NOT NULL ORDER BY "Week Year"

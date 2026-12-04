WITH wy AS (SELECT "Week Year", LAG("Week Year") OVER (ORDER BY "Week Year") AS prev FROM (SELECT DISTINCT "Week Year" FROM "Date")),
dd AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY "Week Year" ORDER BY "Date") AS pos FROM "Date"),
s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
g AS (SELECT DISTINCT "Week Year", "Working Day" FROM "Date"),
r AS (
  SELECT g."Week Year", g."Working Day",
    (SELECT SUM(amt) FROM dd JOIN s USING ("Date") WHERE dd."Week Year" = g."Week Year" AND dd."Working Day" = g."Working Day") AS sales,
    (SELECT SUM(amt) FROM dd JOIN s USING ("Date") WHERE dd."Week Year" = wy.prev) AS pp,
    (SELECT SUM(amt) FROM dd t JOIN s USING ("Date") WHERE t."Week Year" = wy.prev AND t."Working Day" = g."Working Day"
       AND t.pos IN (SELECT pos FROM dd c WHERE c."Week Year" = g."Week Year" AND c."Working Day" = g."Working Day")) AS da
  FROM g JOIN wy USING ("Week Year")
)
SELECT "Week Year", "Working Day", sales, pp, da, da AS sply FROM r
WHERE COALESCE(sales, pp, da) IS NOT NULL
ORDER BY "Week Year", "Working Day"

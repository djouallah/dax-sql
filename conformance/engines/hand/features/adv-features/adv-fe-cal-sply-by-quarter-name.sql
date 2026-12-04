WITH s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
g AS (SELECT "Quarter Name", "Quarter", ANY_VALUE("Year") AS yr, SUM(amt) AS sales FROM s GROUP BY ALL),
r AS (
  SELECT g."Quarter Name", g."Quarter", g.sales,
    (SELECT SUM(p.amt) FROM s p WHERE p."Year" = (SELECT prev FROM y WHERE y."Year" = g.yr)
      AND p."Quarter" - p."Year" * 10 = g."Quarter" - g.yr * 10) AS py
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, py) IS NOT NULL ORDER BY "Quarter"

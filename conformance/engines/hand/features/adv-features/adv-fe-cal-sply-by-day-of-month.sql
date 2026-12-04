WITH s AS (SELECT d.*, x.amt FROM "Date" d LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
y AS (SELECT "Year", LAG("Year") OVER (ORDER BY "Year") AS prev FROM (SELECT DISTINCT "Year" FROM "Date")),
g AS (SELECT "Day of Month", SUM(amt) AS sales, LIST(DISTINCT "Date") AS dates FROM s WHERE "Month" = 202501 GROUP BY ALL),
r AS (
  SELECT g."Day of Month", g.sales,
    (SELECT SUM(p.amt) FROM s p JOIN y ON y.prev = p."Year"
      WHERE EXISTS (SELECT 1 FROM s c WHERE list_contains(g.dates, c."Date") AND c."Year" = y."Year"
        AND c."Month Number" = p."Month Number" AND c."Day of Month" = p."Day of Month")) AS py
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, py) IS NOT NULL ORDER BY "Day of Month"

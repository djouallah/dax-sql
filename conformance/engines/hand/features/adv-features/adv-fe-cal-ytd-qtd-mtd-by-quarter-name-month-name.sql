WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
g AS (SELECT "Quarter Name", "Quarter", "Month Name", "Month Number", SUM(amt) AS sales, MAX("Date") AS maxd FROM s GROUP BY ALL),
r AS (
  SELECT g."Quarter Name", g."Quarter", g."Month Name", g."Month Number", g.sales,
    (SELECT SUM(amt) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Quarter" = (SELECT "Quarter" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS qtd,
    (SELECT SUM(amt) FROM s WHERE s."Month" = (SELECT "Month" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS mtd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, ytd, qtd, mtd) IS NOT NULL ORDER BY "Quarter", "Month Number"

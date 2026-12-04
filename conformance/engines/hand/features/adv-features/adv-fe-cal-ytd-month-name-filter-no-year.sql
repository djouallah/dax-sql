WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
g AS (SELECT "Year", SUM(amt) AS sales, MAX("Date") AS maxd FROM s WHERE "Month Name" = 'March' GROUP BY ALL),
r AS (
  SELECT g."Year", g.sales,
    (SELECT SUM(amt) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Quarter" = (SELECT "Quarter" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS qtd
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, ytd, qtd) IS NOT NULL ORDER BY "Year";
WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
m AS (SELECT * FROM "Date" WHERE "Date" = (SELECT MAX("Date") FROM "Date" WHERE "Month Name" = 'March'))
SELECT
  (SELECT SUM(amt) FROM s, m WHERE s."Year" = m."Year" AND s."Date" <= m."Date") AS ytd,
  (SELECT SUM(amt) FROM s, m WHERE s."Month" = m."Month" AND s."Date" <= m."Date") AS mtd

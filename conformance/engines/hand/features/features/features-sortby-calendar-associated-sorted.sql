WITH amt AS (SELECT "Date", SUM("Amount") AS a FROM "Sales" GROUP BY ALL),
s AS (SELECT d.*, amt.a FROM "Date" d LEFT JOIN amt USING ("Date")),
g AS (SELECT "Quarter Name", "Quarter", SUM(a) AS sales, MAX("Date") AS maxd FROM s GROUP BY ALL),
r AS (SELECT g.*,
        (SELECT SUM(a) FROM s WHERE s."Quarter" = (SELECT "Quarter" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS qtd,
        (SELECT SUM(a) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS ytd
      FROM g)
SELECT "Quarter Name", "Quarter", sales, qtd, ytd FROM r WHERE COALESCE(sales, qtd, ytd) IS NOT NULL ORDER BY "Quarter"

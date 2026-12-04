WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
r AS (
  SELECT a."Date", a.amt AS sales,
    (SELECT SUM(amt) FROM s WHERE s."Year" = a."Year" AND s."Date" <= a."Date") AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Quarter" = a."Quarter" AND s."Date" <= a."Date") AS qtd,
    (SELECT SUM(amt) FROM s WHERE s."Month" = a."Month" AND s."Date" <= a."Date") AS mtd
  FROM s a WHERE a."Date" BETWEEN DATE '2025-03-24' AND DATE '2025-03-30'
)
SELECT * FROM r WHERE COALESCE(sales, ytd, qtd, mtd) IS NOT NULL ORDER BY "Date"

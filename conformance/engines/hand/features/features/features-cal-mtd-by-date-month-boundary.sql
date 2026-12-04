WITH s AS (SELECT dt.*, x.amt FROM "Date" dt LEFT JOIN (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL) x USING ("Date")),
r AS (
  SELECT a."Date", a.amt AS sales,
    (SELECT SUM(amt) FROM s WHERE s."Month" = a."Month" AND s."Date" <= a."Date") AS mtd,
    (SELECT SUM(amt) FROM s WHERE s."Year" = a."Year" AND s."Date" <= a."Date") AS ytd,
    (SELECT SUM(amt) FROM s WHERE s."Week" = a."Week" AND s."Date" <= a."Date") AS wtd,
    (SELECT SUM(amt) FROM s WHERE s."Week Year" = a."Week Year" AND s."Date" <= a."Date") AS wytd
  FROM s a WHERE a."Week" = 202501
)
SELECT * FROM r WHERE COALESCE(sales, mtd, ytd, wtd, wytd) IS NOT NULL ORDER BY "Date"

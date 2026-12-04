-- the blank row's MAX date is blank: DATESINPERIOD starts from the column's earliest date
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
g AS (SELECT "Week Name", MAX("Date") AS maxd FROM "Date" GROUP BY ALL UNION ALL SELECT NULL, NULL),
r AS (
  SELECT g."Week Name",
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date") WHERE x."Week Name" = g."Week Name") AS sales,
    (SELECT SUM(amt) FROM s JOIN "Date" x USING ("Date"), (SELECT COALESCE(g.maxd, (SELECT MIN("Date") FROM "Date")) AS a) a
       WHERE x."Date" > a.a - 14 AND x."Date" <= a.a) AS d14
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, d14) IS NOT NULL ORDER BY "Week Name" NULLS FIRST

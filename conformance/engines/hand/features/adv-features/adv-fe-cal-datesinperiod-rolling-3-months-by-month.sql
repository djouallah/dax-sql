-- the calendar's DATESINPERIOD back from the month's last date: (month of the table, position in it) tuples;
-- the blank row's MAX date is blank: the anchor is the column's earliest date
WITH s AS (SELECT "Date", SUM("Amount") AS amt FROM "Sales" GROUP BY ALL),
ms AS (SELECT "Month", ROW_NUMBER() OVER (ORDER BY "Month") AS mi FROM (SELECT DISTINCT "Month" FROM "Date")),
dd AS (SELECT d.*, ms.mi, ROW_NUMBER() OVER (PARTITION BY d."Month" ORDER BY d."Date") AS pos FROM "Date" d JOIN ms USING ("Month")),
g AS (SELECT "Year", "Month Name", "Month Number", MAX("Date") AS maxd FROM "Date" GROUP BY ALL UNION ALL SELECT NULL, NULL, NULL, NULL),
r AS (
  SELECT g."Year", g."Month Name", g."Month Number",
    (SELECT SUM(amt) FROM s JOIN dd USING ("Date") WHERE dd."Year" = g."Year" AND dd."Month Name" = g."Month Name" AND dd."Month Number" = g."Month Number") AS sales,
    (SELECT SUM(amt) FROM s JOIN dd USING ("Date"), (SELECT mi, pos FROM dd WHERE "Date" = COALESCE(g.maxd, (SELECT MIN("Date") FROM "Date"))) a
       WHERE (dd.mi, dd.pos) > (a.mi - 3, a.pos) AND (dd.mi, dd.pos) <= (a.mi, a.pos)) AS rolling
  FROM g
)
SELECT * FROM r WHERE COALESCE(sales, rolling) IS NOT NULL ORDER BY "Year" NULLS FIRST, "Month Number" NULLS FIRST

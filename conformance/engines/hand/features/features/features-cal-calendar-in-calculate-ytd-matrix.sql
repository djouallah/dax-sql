WITH d AS (
  SELECT * FROM "Date" WHERE "Week Year" = 2025 AND "Week" IN (202501, 202504)
),
s AS (
  SELECT dt."Date", dt."Week", dt."Week Year", SUM(x."Amount") AS amt
  FROM "Date" dt LEFT JOIN "Sales" x ON x."Date" = dt."Date"
  GROUP BY ALL
),
wk AS (
  SELECT "Week", LAG("Week") OVER (ORDER BY "Week") AS prev_week FROM (SELECT DISTINCT "Week" FROM "Date")
),
g AS (
  SELECT "Week Name", "Week", "Day Name", "Day of Week",
         GROUPING("Week Name") AS gw, GROUPING("Day Name") AS gd,
         MIN("Date") AS mind, MAX("Date") AS maxd, LIST("Date") AS dates
  FROM d
  GROUP BY GROUPING SETS ((), ("Week Name", "Week"), ("Week Name", "Week", "Day Name", "Day of Week"))
),
r AS (
  SELECT g.*,
    (SELECT SUM(amt) FROM s WHERE list_contains(g.dates, s."Date")) AS sales,
    (SELECT SUM(amt) FROM s WHERE s."Week" = (SELECT "Week" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS wtd,
    (SELECT SUM(amt) FROM s WHERE s."Week Year" = (SELECT "Week Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS wytd,
    (SELECT SUM(amt) FROM s WHERE s."Week" = (SELECT prev_week FROM wk WHERE wk."Week" = (SELECT "Week" FROM "Date" WHERE "Date" = g.mind))) AS pw
  FROM g
)
SELECT "Week Name", "Week", "Day Name", "Day of Week", gw = 1 AS "IsGrandTotalRowTotal", gd = 1 AS "IsDM1Total",
       sales, wtd, wytd, pw
FROM r
WHERE sales IS NOT NULL OR wtd IS NOT NULL OR wytd IS NOT NULL OR pw IS NOT NULL
ORDER BY gw DESC, "Week", "Week Name", gd DESC, "Day of Week", "Day Name"

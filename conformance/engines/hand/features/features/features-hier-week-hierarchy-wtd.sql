WITH d AS (SELECT * FROM "Date" WHERE "Week Year" = 2025 AND "Week" IN (202501, 202502)),
amt AS (SELECT "Date", SUM("Amount") AS a FROM "Sales" GROUP BY ALL),
g AS (
  SELECT "Week Name", "Week", "Day Name", "Day of Week",
         grouping("Week Name") = 1 AS tw, grouping("Day Name") = 1 AS td,
         SUM(amt.a) AS sales, MAX(d."Date") AS maxd
  FROM d LEFT JOIN amt USING ("Date")
  GROUP BY GROUPING SETS ((), ("Week Name", "Week"), ("Week Name", "Week", "Day Name", "Day of Week"))),
r AS (
  SELECT g.*, (SELECT SUM(amt.a) FROM "Date" dd JOIN amt USING ("Date")
               WHERE dd."Week" = (SELECT "Week" FROM "Date" WHERE "Date" = g.maxd) AND dd."Date" <= g.maxd) AS wtd
  FROM g)
SELECT "Week Name", "Week", "Day Name", "Day of Week", tw, td, sales, wtd FROM r
WHERE sales IS NOT NULL OR wtd IS NOT NULL
ORDER BY tw DESC, "Week", td DESC, "Day of Week"

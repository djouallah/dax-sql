WITH g AS (SELECT "Month", MAX("Date") AS maxd FROM "Date" GROUP BY ALL),
a AS (SELECT g."Month", g.maxd, d."Year", d."Quarter", d."Month" AS m FROM g JOIN "Date" d ON d."Date" = g.maxd),
r AS (
  SELECT a."Month",
    (SELECT COUNT(*) FROM "Date" x WHERE x."Year" = a."Year" AND x."Date" <= a.maxd) AS ytd_days,
    (SELECT COUNT(*) FROM "Date" x WHERE x."Quarter" = a."Quarter" AND x."Date" <= a.maxd) AS qtd_days,
    (SELECT COUNT(*) FROM "Date" x WHERE x."Month" = a.m AND x."Date" <= a.maxd) AS mtd_days,
    (SELECT MIN("Date") FROM "Date" x WHERE x."Year" = a."Year" AND x."Date" <= a.maxd) AS ytd_first
  FROM a
)
SELECT * FROM r ORDER BY "Month"

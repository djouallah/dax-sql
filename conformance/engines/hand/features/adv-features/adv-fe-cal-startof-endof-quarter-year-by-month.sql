WITH g AS (SELECT DISTINCT "Month", "Quarter", "Year" FROM "Date"),
r AS (
  SELECT g."Month",
    (SELECT MIN("Date") FROM "Date" d WHERE d."Quarter" = g."Quarter") AS q_start,
    (SELECT MAX("Date") FROM "Date" d WHERE d."Quarter" = g."Quarter") AS q_end,
    (SELECT MIN("Date") FROM "Date" d WHERE d."Year" = g."Year") AS y_start,
    (SELECT MAX("Date") FROM "Date" d WHERE d."Year" = g."Year") AS y_end
  FROM g
)
SELECT * FROM r WHERE COALESCE(q_start, q_end, y_start, y_end) IS NOT NULL ORDER BY "Month"

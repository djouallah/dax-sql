WITH g AS (SELECT "Quarter Name", MAX("Date") AS lastd FROM "Date" GROUP BY ALL),
r AS (
  SELECT g."Quarter Name",
    (SELECT SUM("Quantity") FROM "Sales" x WHERE x."Date" = g.lastd) AS closing,
    (SELECT SUM("Quantity") FROM "Sales" x WHERE x."Date" = g.lastd AND x."StoreKey" = 2) AS closing_lyon
  FROM g
)
SELECT * FROM r WHERE COALESCE(closing, closing_lyon) IS NOT NULL ORDER BY "Quarter Name"

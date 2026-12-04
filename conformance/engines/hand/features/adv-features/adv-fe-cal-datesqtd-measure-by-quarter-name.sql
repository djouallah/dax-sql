WITH s AS (SELECT "Date", SUM("Quantity") AS qty FROM "Sales" GROUP BY ALL),
g AS (SELECT "Quarter Name", MAX("Date") AS maxd FROM "Date" GROUP BY ALL),
r AS (
  SELECT g."Quarter Name",
    (SELECT SUM(qty) FROM s JOIN "Date" x USING ("Date") WHERE x."Quarter Name" = g."Quarter Name") AS qty,
    (SELECT SUM(qty) FROM s JOIN "Date" x USING ("Date") WHERE x."Quarter" = (SELECT "Quarter" FROM "Date" WHERE "Date" = g.maxd) AND x."Date" <= g.maxd) AS qtd
  FROM g
)
SELECT * FROM r WHERE COALESCE(qty, qtd) IS NOT NULL ORDER BY "Quarter Name"

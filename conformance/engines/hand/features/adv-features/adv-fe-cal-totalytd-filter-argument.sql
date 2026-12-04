WITH s AS (
  SELECT d.*, x.amt, x.bikes FROM "Date" d LEFT JOIN (
    SELECT f."Date", SUM(f."Amount") AS amt, SUM(f."Amount") FILTER (WHERE p."Category" = 'Bikes') AS bikes
    FROM "Sales" f LEFT JOIN "Product" p USING ("ProductKey") GROUP BY ALL) x USING ("Date")
),
g AS (SELECT "Month", MAX("Date") AS maxd FROM s GROUP BY ALL),
r AS (
  SELECT g."Month",
    (SELECT SUM(amt) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS ytd,
    (SELECT SUM(bikes) FROM s WHERE s."Year" = (SELECT "Year" FROM "Date" WHERE "Date" = g.maxd) AND s."Date" <= g.maxd) AS bikes_ytd
  FROM g
)
SELECT * FROM r WHERE COALESCE(ytd, bikes_ytd) IS NOT NULL ORDER BY "Month"

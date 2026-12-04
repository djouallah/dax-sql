-- TOTALYTD of the ISO week calendar by week: the dates of the week year of the context's last date, up
-- to that date.
WITH d AS (SELECT "Date", "Week", "Week Year" FROM "Date" UNION ALL SELECT NULL, NULL, NULL),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
g AS (SELECT "Week Year", "Week", max("Date") AS last_d, sum(amt) AS s FROM d LEFT JOIN a USING ("Date") GROUP BY ALL),
r AS (
  SELECT g."Week Year", g."Week", g.s,
    (SELECT sum(amt) FROM d l JOIN d p ON p."Week Year" = l."Week Year" AND p."Date" <= l."Date" JOIN a ON a."Date" = p."Date"
      WHERE l."Date" = g.last_d) AS ytd
  FROM g)
SELECT * FROM r WHERE s IS NOT NULL OR ytd IS NOT NULL ORDER BY "Week" NULLS FIRST

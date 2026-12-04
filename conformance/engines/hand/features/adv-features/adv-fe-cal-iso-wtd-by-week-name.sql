-- TOTALWTD of the ISO week calendar by Week Name: the dates of the week of the context's last date,
-- up to that date.
WITH d AS (SELECT "Date", "Week", "Week Name" FROM "Date" UNION ALL SELECT NULL, NULL, NULL),
a AS (SELECT "Date", sum(Amount) AS amt FROM Sales GROUP BY 1),
g AS (SELECT "Week Name", max("Date") AS last_d, sum(amt) AS s FROM d LEFT JOIN a USING ("Date") GROUP BY 1),
r AS (
  SELECT g."Week Name", g.s,
    (SELECT sum(amt) FROM d l JOIN d p ON p."Week" = l."Week" AND p."Date" <= l."Date" JOIN a ON a."Date" = p."Date"
      WHERE l."Date" = g.last_d) AS wtd
  FROM g)
SELECT * FROM r WHERE s IS NOT NULL OR wtd IS NOT NULL ORDER BY "Week Name" NULLS FIRST

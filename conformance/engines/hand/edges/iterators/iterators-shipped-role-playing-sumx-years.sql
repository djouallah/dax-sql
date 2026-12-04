-- By 'Date'[Year] (with Date's blank row) and a total. Shipped Amount is Sales Amount by ship year
-- (USERELATIONSHIP: NULL ship dates and those past the Date table fall in the blank row; the total
-- is every sale). VALUES(Year) has the blank row (a Direct Lake model), so summing Shipped Amount
-- over the years at the total is every sale too, with or without the ship relationship, which
-- counts three years. The last ship date under it.
WITH f AS (
  SELECT sd.Year AS sy, x."Ship Date" AS sdate, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN "Date" sd ON sd."Date" = x."Ship Date"),
y AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
per AS (
  SELECT y.Year, false AS tot,
    (SELECT SUM(amt) FROM f WHERE f.sy IS NOT DISTINCT FROM y.Year) AS shipped,
    (SELECT SUM(amt) FROM f WHERE f.sy IS NOT DISTINCT FROM y.Year) AS summed,
    (SELECT SUM(amt) FROM f WHERE f.sy IS NOT DISTINCT FROM y.Year) AS under,
    1 AS years,
    (SELECT MAX(sdate) FROM f WHERE f.sy IS NOT DISTINCT FROM y.Year) AS last
  FROM y),
total AS (
  SELECT NULL::BIGINT, true,
    (SELECT SUM(amt) FROM f),
    (SELECT SUM(amt) FROM f),
    (SELECT SUM(amt) FROM f),
    (SELECT COUNT(*) FROM y),
    (SELECT MAX(sdate) FROM f)),
r AS (SELECT * FROM per UNION ALL SELECT * FROM total)
SELECT Year, tot, shipped, summed, under, years, last FROM r
WHERE shipped IS NOT NULL OR summed IS NOT NULL OR under IS NOT NULL OR last IS NOT NULL
ORDER BY tot, Year NULLS FIRST

-- By 'Date'[Year] with Date's blank row (NULL): lines and sales by order date; through the ship
-- date (USERELATIONSHIP) the NULL ship dates and those past the Date table fall in the blank row:
-- shipped amount and lines, unshipped lines by ship date, and all lines with ALL('Date')
WITH f AS (
  SELECT od.Year AS oy, sd.Year AS sy, s."Ship Date" IS NULL AS unshipped,
    s.Quantity * s."Unit Price" AS amt
  FROM Sales AS s
  LEFT JOIN "Date" AS od ON od."Date" = s."Order Date"
  LEFT JOIN "Date" AS sd ON sd."Date" = s."Ship Date"
),
g AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
m AS (
  SELECT g.Year,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE oy IS NOT DISTINCT FROM g.Year) AS lines,
    (SELECT SUM(amt) FROM f WHERE oy IS NOT DISTINCT FROM g.Year) AS sales,
    (SELECT SUM(amt) FROM f WHERE sy IS NOT DISTINCT FROM g.Year) AS shipped,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE sy IS NOT DISTINCT FROM g.Year) AS shipped_lines,
    (SELECT NULLIF(COUNT(*), 0) FROM f WHERE sy IS NOT DISTINCT FROM g.Year AND unshipped) AS unshipped,
    (SELECT NULLIF(COUNT(*), 0) FROM f) AS all_lines
  FROM g
)
SELECT * FROM m
WHERE lines IS NOT NULL OR sales IS NOT NULL OR shipped IS NOT NULL OR shipped_lines IS NOT NULL
   OR unshipped IS NOT NULL OR all_lines IS NOT NULL
ORDER BY Year NULLS FIRST

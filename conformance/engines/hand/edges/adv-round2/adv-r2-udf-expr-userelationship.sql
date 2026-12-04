-- per year (and Date's blank row): the sales and lines by ship date (lines shipped on no date of
-- Date, or not shipped, on the blank row), and the lines by order date
WITH y AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
sh AS (SELECT d.Year, SUM(x.Quantity * x."Unit Price") AS amt, COUNT(*) AS n
  FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Ship Date" GROUP BY d.Year),
od AS (SELECT d.Year, COUNT(*) AS n
  FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date" GROUP BY d.Year)
SELECT y.Year, sh.amt, sh.n, od.n
FROM y LEFT JOIN sh ON sh.Year IS NOT DISTINCT FROM y.Year
LEFT JOIN od ON od.Year IS NOT DISTINCT FROM y.Year
WHERE sh.amt IS NOT NULL OR sh.n IS NOT NULL OR od.n IS NOT NULL
ORDER BY y.Year NULLS FIRST

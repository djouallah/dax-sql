-- by year (Date's blank row: on the ship date, blank ship dates and those past the Date table):
-- shipped amount and lines on the ship date, lines on the order date
WITH g AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
s AS (SELECT d.Year, x.Quantity * x."Unit Price" AS amt FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Ship Date"),
o AS (SELECT d.Year FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Order Date"),
m AS (
  SELECT g.Year,
    (SELECT SUM(amt) FROM s WHERE s.Year IS NOT DISTINCT FROM g.Year) AS shipped,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Year IS NOT DISTINCT FROM g.Year) AS shipped_lines,
    (SELECT NULLIF(COUNT(*), 0) FROM o WHERE o.Year IS NOT DISTINCT FROM g.Year) AS order_lines
  FROM g)
SELECT * FROM m WHERE shipped IS NOT NULL OR shipped_lines IS NOT NULL OR order_lines IS NOT NULL
ORDER BY Year NULLS FIRST

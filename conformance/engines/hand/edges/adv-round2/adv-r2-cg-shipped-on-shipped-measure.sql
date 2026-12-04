-- by year and quarter on the ship date (Date's blank row takes blank ship dates and those past the
-- Date table): shipped amount, unshipped lines (blank ship dates: only on the blank row), and the
-- year to date of the shipped amount up to the quarter's end
WITH g AS (SELECT DISTINCT Year, Quarter FROM "Date" UNION ALL SELECT NULL, NULL),
s AS (
  SELECT d.Year, d.Quarter, x."Ship Date" AS sd, x.Quantity * x."Unit Price" AS amt
  FROM Sales x LEFT JOIN "Date" d ON d."Date" = x."Ship Date"),
m AS (
  SELECT g.Year, g.Quarter,
    (SELECT SUM(amt) FROM s WHERE s.Year IS NOT DISTINCT FROM g.Year AND s.Quarter IS NOT DISTINCT FROM g.Quarter) AS shipped,
    (SELECT NULLIF(COUNT(*), 0) FROM s WHERE s.Year IS NOT DISTINCT FROM g.Year AND s.Quarter IS NOT DISTINCT FROM g.Quarter AND s.sd IS NULL) AS unshipped,
    CASE WHEN g.Year IS NOT NULL THEN
      (SELECT SUM(amt) FROM s WHERE s.Year = g.Year AND s.Quarter <= g.Quarter) END AS ytd
  FROM g)
SELECT * FROM m WHERE shipped IS NOT NULL OR unshipped IS NOT NULL OR ytd IS NOT NULL
ORDER BY Year NULLS FIRST, Quarter NULLS FIRST

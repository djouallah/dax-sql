-- running totals within each year, months by name and by number
WITH a AS (SELECT DISTINCT Year, "Month Name" AS n, "Month Number" AS m FROM (SELECT Year, "Month Name", "Month Number" FROM "Date" UNION ALL SELECT NULL, NULL, NULL)),
v AS (SELECT a.*, (SELECT SUM(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s."Date"
  WHERE d.Year IS NOT DISTINCT FROM a.Year AND d."Month Name" IS NOT DISTINCT FROM a.n AND d."Month Number" IS NOT DISTINCT FROM a.m) AS sales FROM a),
r AS (SELECT *,
  SUM(sales) OVER (PARTITION BY Year ORDER BY n IS NOT NULL, lower(n), m ROWS UNBOUNDED PRECEDING) AS by_n,
  SUM(sales) OVER (PARTITION BY Year ORDER BY m IS NOT NULL, m, lower(n) ROWS UNBOUNDED PRECEDING) AS by_m FROM v)
SELECT Year, n, m, sales, by_n, by_m FROM r
WHERE sales IS NOT NULL OR by_n IS NOT NULL OR by_m IS NOT NULL
ORDER BY Year IS NOT NULL, Year, m IS NOT NULL, m

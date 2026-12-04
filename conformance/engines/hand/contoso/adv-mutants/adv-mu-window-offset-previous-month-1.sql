-- By year and month (with Date's blank row): sales, and the sales of the month before in the same year.
WITH k AS (SELECT DISTINCT Year, Month FROM "Date" UNION SELECT NULL, NULL),
m AS (SELECT k.Year, k.Month, (SELECT sum(s.Amount) FROM Sales s JOIN "Date" d ON d."Date" = s.OrderDate
        WHERE d.Year IS NOT DISTINCT FROM k.Year AND d.Month IS NOT DISTINCT FROM k.Month) AS s FROM k),
g AS (SELECT Year, Month, s, lag(s) OVER (PARTITION BY Year ORDER BY coalesce(Month, 0)) AS prev FROM m)
SELECT * FROM g WHERE s IS NOT NULL OR prev IS NOT NULL ORDER BY Year NULLS FIRST, Month NULLS FIRST

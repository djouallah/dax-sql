-- By year (with Date's blank row): sales over the direct path; products returned in the year.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     sy AS (SELECT d.Year, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
     ry AS (SELECT d.Year, count(DISTINCT r.ProductKey) AS n FROM Returns r JOIN "Date" d ON d.Date = r.Date GROUP BY d.Year)
SELECT y.Year, sy.v, sy.v, ry.n
FROM years y LEFT JOIN sy ON sy.Year IS NOT DISTINCT FROM y.Year LEFT JOIN ry ON ry.Year IS NOT DISTINCT FROM y.Year
WHERE sy.v IS NOT NULL OR ry.n IS NOT NULL
ORDER BY y.Year NULLS FIRST

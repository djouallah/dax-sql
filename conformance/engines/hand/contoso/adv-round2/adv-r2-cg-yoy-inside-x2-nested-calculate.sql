-- By year (with Date's blank row): YOY = sales - sales a year back; x2 doubles it, plus1 adds one.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
sy AS (SELECT d.Year, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
r AS (SELECT y.Year, CASE WHEN c.v IS NULL AND p.v IS NULL THEN NULL ELSE coalesce(c.v, 0) - coalesce(p.v, 0) END AS yoy
      FROM years y LEFT JOIN sy c ON c.Year = y.Year LEFT JOIN sy p ON p.Year = y.Year - 1)
SELECT Year, yoy * 2, yoy * 2, coalesce(yoy, 0) + 1 FROM r ORDER BY Year NULLS FIRST

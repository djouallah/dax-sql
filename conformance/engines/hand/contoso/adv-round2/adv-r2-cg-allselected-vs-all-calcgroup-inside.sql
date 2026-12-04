-- By year (with Date's blank row): the PY item on each column's measure reference: sales of the year before.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
sy AS (SELECT d.Year, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
r AS (SELECT y.Year, p.v AS py FROM years y LEFT JOIN sy p ON p.Year = y.Year - 1)
SELECT Year, py, py, py FROM r WHERE py IS NOT NULL ORDER BY Year NULLS FIRST

-- By year (with Date's blank row): YOY = sales - sales a year back; Scale wraps it.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     sy AS (SELECT d.Year, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
     r AS (SELECT y.Year, cur.v AS c, prev.v AS p FROM years y
           LEFT JOIN sy cur ON cur.Year IS NOT DISTINCT FROM y.Year LEFT JOIN sy prev ON prev.Year = y.Year - 1),
     o AS (SELECT Year,
       CASE WHEN c IS NULL AND p IS NULL THEN NULL ELSE coalesce(c, 0) - coalesce(p, 0) END AS yoy FROM r)
SELECT Year, yoy, yoy * 2, coalesce(yoy, 0) + 1 FROM o
WHERE yoy IS NOT NULL OR coalesce(yoy, 0) + 1 IS NOT NULL
ORDER BY Year NULLS FIRST

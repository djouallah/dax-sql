-- By year (Date's blank row included) and item: Current, PY (SAMEPERIODLASTYEAR), YOY = Current - PY; blank cells dropped.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     cur AS (SELECT d.Year, sum(s.Amount) AS v FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
     pyd AS (SELECT DISTINCT d.Year, CAST(d.Date - INTERVAL 1 YEAR AS DATE) AS Date FROM "Date" d),
     py AS (SELECT p.Year, sum(s.Amount) AS v FROM pyd p JOIN "Date" d ON d.Date = p.Date JOIN Sales s ON s.OrderDate = p.Date GROUP BY p.Year),
     r AS (SELECT y.Year, c.v AS c, p.v AS p FROM years y
           LEFT JOIN cur c ON c.Year IS NOT DISTINCT FROM y.Year LEFT JOIN py p ON p.Year = y.Year),
     o AS (SELECT Year, 'Current' AS item, c AS v FROM r
           UNION ALL SELECT Year, 'PY', p FROM r
           UNION ALL SELECT Year, 'YOY', CASE WHEN c IS NULL AND p IS NULL THEN NULL ELSE coalesce(c, 0) - coalesce(p, 0) END FROM r)
SELECT Year, item, v FROM o WHERE v IS NOT NULL

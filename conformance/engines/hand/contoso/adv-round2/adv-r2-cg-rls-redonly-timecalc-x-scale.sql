-- Role RedOnly: quantity of red products by year (with Date's blank row) x Time Calc (Current, PY,
-- YOY) x Scale (x2 doubles, plus1 adds one, wrapping the time item).
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION ALL SELECT NULL),
q AS (SELECT d.Year, sum(s.Qty) AS v FROM Sales s JOIN Product p ON p.ProductKey = s.ProductKey AND p.Color = 'Red'
      JOIN "Date" d ON d.Date = s.OrderDate GROUP BY d.Year),
b AS (SELECT y.Year, c.v AS cur, p.v AS prev FROM years y LEFT JOIN q c ON c.Year = y.Year LEFT JOIN q p ON p.Year = y.Year - 1),
t AS (SELECT Year, 'Current' AS item, cur AS v FROM b
      UNION ALL SELECT Year, 'PY', prev FROM b
      UNION ALL SELECT Year, 'YOY', CASE WHEN cur IS NULL AND prev IS NULL THEN NULL ELSE coalesce(cur, 0) - coalesce(prev, 0) END FROM b),
r AS (SELECT Year, item, 'x2' AS sc, v * 2 AS v FROM t UNION ALL SELECT Year, item, 'plus1', coalesce(v, 0) + 1 FROM t)
SELECT Year, item, sc, v FROM r WHERE v IS NOT NULL ORDER BY Year NULLS FIRST, item, sc

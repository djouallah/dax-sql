-- By year (with Date's blank row): every color x city (each with its blank row), the year not filtering them.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     colors AS (SELECT DISTINCT Color FROM Product UNION SELECT NULL),
     cities AS (SELECT DISTINCT City FROM Customer UNION SELECT NULL),
     s AS (SELECT d.Year, p.Color, c.City, sum(x.Amount) AS v FROM Sales x JOIN Product p USING (ProductKey)
           JOIN Customer c USING (CustomerKey) JOIN "Date" d ON d.Date = x.OrderDate GROUP BY ALL),
     g AS (SELECT y.Year, co.Color, ci.City, s.v FROM years y, colors co, cities ci
           LEFT JOIN s ON s.Year IS NOT DISTINCT FROM y.Year AND s.Color IS NOT DISTINCT FROM co.Color AND s.City IS NOT DISTINCT FROM ci.City),
     r AS (SELECT Year, nullif(count(*) FILTER (WHERE coalesce(v, 0) > 0), 0) AS a, count(*) AS b, sum(v) AS c FROM g GROUP BY Year)
SELECT * FROM r ORDER BY Year NULLS FIRST

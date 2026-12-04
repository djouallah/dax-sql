-- By year (with Date's blank row). A filter on the date table's key removes the year; Month keeps it.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
     sd AS (SELECT d.*, s.Amount FROM Sales s JOIN "Date" d ON d.Date = s.OrderDate),
     r AS (SELECT y.Year,
       (SELECT sum(Amount) FROM sd WHERE sd.Year IS NOT DISTINCT FROM y.Year) AS a,
       (SELECT sum(Amount) FROM sd WHERE sd.Date >= DATE '2024-01-01') AS b,
       (SELECT sum(Amount) FROM sd WHERE sd.Year IS NOT DISTINCT FROM y.Year AND sd.Month = 1) AS c,
       (SELECT sum(Amount) FROM sd WHERE sd.Date >= DATE '2024-01-01') AS d
     FROM years y)
SELECT * FROM r WHERE coalesce(a, b, c, d) IS NOT NULL ORDER BY Year NULLS FIRST

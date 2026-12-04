-- Per year (with Date's blank row): all sales (the order date no longer filters), and the sales shipped that year.
WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
g AS (SELECT y.Year, (SELECT sum(Amount) FROM Sales) AS a,
        (SELECT sum(Amount) FROM Sales s LEFT JOIN "Date" d ON d.Date = s.ShipDate WHERE d.Year IS NOT DISTINCT FROM y.Year) AS b
      FROM years y)
SELECT * FROM g WHERE a IS NOT NULL OR b IS NOT NULL ORDER BY Year NULLS FIRST

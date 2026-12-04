WITH years AS (SELECT DISTINCT Year FROM "Date" UNION SELECT NULL),
f AS (SELECT s.Amount, s.OrderDate, o.Year AS oy, sh.Year AS sy FROM Sales s
      LEFT JOIN "Date" o ON o.Date = s.OrderDate LEFT JOIN "Date" sh ON sh.Date = s.ShipDate),
g AS (SELECT y.Year,
        (SELECT sum(Amount) FROM f WHERE sy IS NOT DISTINCT FROM y.Year) AS ship,
        (SELECT sum(Amount) FROM f WHERE sy IS NOT DISTINCT FROM y.Year AND OrderDate < DATE '2024-01-01') AS ship23,
        (SELECT sum(Amount) FROM f WHERE oy IS NOT DISTINCT FROM y.Year) AS ord,
        (SELECT sum(Amount) FROM f WHERE oy IS NOT DISTINCT FROM y.Year) AS ord2
      FROM years y)
SELECT * FROM g WHERE ship IS NOT NULL OR ship23 IS NOT NULL OR ord IS NOT NULL OR ord2 IS NOT NULL
ORDER BY Year NULLS FIRST

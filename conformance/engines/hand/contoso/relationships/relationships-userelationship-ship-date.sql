-- Per year (Date's blank row included): sales by order date and by ship date; rows with both blank dropped.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION SELECT NULL),
     o AS (SELECT d."Year", sum(s.Amount) AS a FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY d."Year"),
     h AS (SELECT d."Year", sum(s.Amount) AS a FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.ShipDate GROUP BY d."Year")
SELECT y."Year", o.a, h.a
FROM years y LEFT JOIN o ON o."Year" IS NOT DISTINCT FROM y."Year" LEFT JOIN h ON h."Year" IS NOT DISTINCT FROM y."Year"
WHERE o.a IS NOT NULL OR h.a IS NOT NULL

-- Per year (Date's blank row included): quantity by order date and returns by return date; rows with both blank dropped.
WITH years AS (SELECT DISTINCT "Year" FROM "Date" UNION SELECT NULL),
     q AS (SELECT d."Year", sum(s.Qty) AS q FROM Sales s LEFT JOIN "Date" d ON d."Date" = s.OrderDate GROUP BY d."Year"),
     r AS (SELECT d."Year", sum(x.ReturnQty) AS r FROM Returns x LEFT JOIN "Date" d ON d."Date" = x."Date" GROUP BY d."Year")
SELECT y."Year", q.q, r.r
FROM years y LEFT JOIN q ON q."Year" IS NOT DISTINCT FROM y."Year" LEFT JOIN r ON r."Year" IS NOT DISTINCT FROM y."Year"
WHERE q.q IS NOT NULL OR r.r IS NOT NULL

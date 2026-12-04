-- order dates missing from Date fall under its blank row
SELECT d.YearMonth, NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s LEFT JOIN "Date" AS d ON s."Order Date" = d."Date"
GROUP BY d.YearMonth

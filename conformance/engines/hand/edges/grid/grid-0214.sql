-- per Month Name of a non-blank date, sales by order date
SELECT d."Month Name", SUM(s.Quantity) AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE d."Date" IS NOT NULL
GROUP BY d."Month Name"

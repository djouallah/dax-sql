-- Sales Amount per Date of 2023 (days with no sales dropped); the sampling's limit (3500) is above
-- the number of points, so every point is kept
SELECT d."Date", SUM(s.Quantity * s."Unit Price") AS amount
FROM Sales AS s JOIN "Date" AS d ON d."Date" = s."Order Date"
WHERE d.Year = 2023
GROUP BY d."Date"
HAVING SUM(s.Quantity * s."Unit Price") IS NOT NULL
ORDER BY d."Date"

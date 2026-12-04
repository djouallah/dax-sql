-- The months of the tuple filter (month, year), each with its quantity under the tuple; blank dropped.
WITH pairs(m, y) AS (VALUES (1, 2023))
SELECT d.Month, sum(s.Quantity) AS q
FROM Sales s JOIN "Date" d ON d."Date" = s."Order Date" JOIN pairs p ON d.Month = p.m AND d.Year = p.y
GROUP BY d.Month
HAVING sum(s.Quantity) IS NOT NULL

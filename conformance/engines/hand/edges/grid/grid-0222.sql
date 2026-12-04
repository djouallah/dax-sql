-- DISTINCTCOUNT counts a blank CustomerKey as one more value
SELECT d."Month Name", s."Line Number", (COUNT(DISTINCT s.CustomerKey) + MAX(CASE WHEN s.CustomerKey IS NULL THEN 1 ELSE 0 END)) AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Order Date" = d."Date"
GROUP BY d."Month Name", s."Line Number"

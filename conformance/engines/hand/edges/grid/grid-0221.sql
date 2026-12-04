-- customers 1..24 (a blank key compares as 0: excluded), lines per Month Name
SELECT d."Month Name", COUNT(*) AS v
FROM Sales AS s
LEFT JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE COALESCE(s.CustomerKey, 0) BETWEEN 1 AND 24
GROUP BY d."Month Name"

-- per Month Name in 2023/2024; DISTINCTCOUNTNOBLANK: none counted is blank
SELECT d."Month Name", NULLIF(COUNT(DISTINCT s.CustomerKey), 0) AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE d."Year" IN (2024, 2023) AND d."Date" IS NOT NULL
GROUP BY d."Month Name"

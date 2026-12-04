SELECT d."Month Name", SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s
JOIN "Date" AS d ON s."Order Date" = d."Date"
WHERE d."Year Month" IN ('2024-04', '2023-08')
GROUP BY d."Month Name"

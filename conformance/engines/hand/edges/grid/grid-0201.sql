SELECT t."Square Meters", SUM(s.Quantity * s."Unit Cost") AS v
FROM Sales AS s LEFT JOIN Store AS t ON s.StoreKey = t.StoreKey
WHERE s."Ship Date" = DATE '2023-10-07'
GROUP BY t."Square Meters"

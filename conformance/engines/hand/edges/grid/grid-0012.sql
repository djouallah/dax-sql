SELECT CustomerKey, COUNT(*) AS v FROM Sales
WHERE CustomerKey IS NULL OR "Unit Price" IN (5, 0.2)
GROUP BY CustomerKey

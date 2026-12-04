SELECT CustomerKey, SUM(Quantity * "Unit Cost") AS v FROM Sales
WHERE CustomerKey IS NOT NULL
GROUP BY CustomerKey

SELECT CustomerKey, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY CustomerKey ORDER BY CustomerKey NULLS FIRST

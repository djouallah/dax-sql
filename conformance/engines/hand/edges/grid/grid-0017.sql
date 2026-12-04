SELECT CustomerKey, SUM(Quantity * "Unit Price") AS v FROM Sales GROUP BY CustomerKey
ORDER BY v DESC NULLS LAST, CustomerKey NULLS FIRST

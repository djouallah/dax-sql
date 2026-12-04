SELECT CustomerKey, SUM(Quantity * "Unit Cost") AS v FROM Sales GROUP BY CustomerKey

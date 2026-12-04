SELECT CustomerKey, Quantity, SUM(Quantity * "Unit Cost") AS v FROM Sales GROUP BY CustomerKey, Quantity

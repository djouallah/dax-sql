SELECT Quantity, SUM(Quantity * "Net Price") AS v FROM Sales WHERE CustomerKey = 20 OR "Unit Cost" >= 19.9 GROUP BY Quantity

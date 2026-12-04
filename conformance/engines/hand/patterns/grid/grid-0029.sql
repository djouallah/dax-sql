SELECT Quantity, (SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0)) AS v FROM Sales WHERE CustomerKey IN (92, 1) GROUP BY Quantity

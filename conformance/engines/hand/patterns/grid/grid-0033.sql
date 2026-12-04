SELECT Quantity, SUM(Quantity * "Unit Cost") AS v FROM Sales GROUP BY Quantity HAVING COUNT(DISTINCT "Order Number") > 0

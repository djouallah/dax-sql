SELECT Quantity, SUM(Quantity * "Unit Price") AS a, SUM(Quantity * "Unit Cost") AS b FROM Sales GROUP BY Quantity

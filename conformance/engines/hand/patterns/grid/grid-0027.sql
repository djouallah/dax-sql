SELECT Quantity, SUM(Quantity * "Unit Cost") AS a, COUNT(DISTINCT CustomerKey) AS b FROM Sales GROUP BY Quantity

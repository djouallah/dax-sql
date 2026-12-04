SELECT Quantity, COUNT(DISTINCT ProductKey) AS v FROM Sales GROUP BY Quantity ORDER BY Quantity

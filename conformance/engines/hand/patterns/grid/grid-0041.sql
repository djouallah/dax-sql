SELECT Quantity, COUNT(*) AS v FROM Sales WHERE NOT (Quantity = 5) GROUP BY Quantity

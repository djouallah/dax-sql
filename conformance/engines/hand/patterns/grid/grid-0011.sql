SELECT EmployeeKey, Quantity, COUNT(DISTINCT ProductKey) AS v FROM Sales GROUP BY EmployeeKey, Quantity

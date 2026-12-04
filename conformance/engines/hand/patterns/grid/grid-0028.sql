SELECT Quantity, EmployeeKey, SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY Quantity, EmployeeKey

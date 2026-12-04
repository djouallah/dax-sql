SELECT EmployeeKey, SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY EmployeeKey ORDER BY EmployeeKey

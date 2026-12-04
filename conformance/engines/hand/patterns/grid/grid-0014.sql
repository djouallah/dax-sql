SELECT EmployeeKey, SUM(Quantity * "Net Price") AS v FROM Sales WHERE EmployeeKey <> 15 OR EmployeeKey >= 10 GROUP BY EmployeeKey

SELECT EmployeeKey, SUM(Quantity * "Unit Cost") AS v FROM Sales WHERE NOT (ProductKey = 12) GROUP BY EmployeeKey

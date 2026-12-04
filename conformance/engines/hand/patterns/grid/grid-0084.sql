SELECT EmployeeKey, SUM(Quantity * "Unit Cost") AS v FROM Sales GROUP BY EmployeeKey ORDER BY v DESC, EmployeeKey

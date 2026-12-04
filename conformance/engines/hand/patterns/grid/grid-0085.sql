SELECT EmployeeKey, COUNT(DISTINCT ProductKey) AS v FROM Sales GROUP BY EmployeeKey

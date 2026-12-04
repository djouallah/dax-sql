SELECT EmployeeKey, COUNT(DISTINCT ProductKey) AS a, COUNT(DISTINCT ProductKey) AS b FROM Sales GROUP BY EmployeeKey

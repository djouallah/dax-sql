SELECT EmployeeKey, SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY EmployeeKey HAVING COUNT(DISTINCT ProductKey) > 0

SELECT EmployeeKey, SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY ROLLUP (EmployeeKey) ORDER BY EmployeeKey IS NULL, EmployeeKey

SELECT EmployeeKey, COUNT(DISTINCT CustomerKey) AS v FROM Sales WHERE ProductKey <> 16 OR ProductKey = 37 GROUP BY EmployeeKey

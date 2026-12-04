SELECT EmployeeKey, COUNT(DISTINCT CustomerKey) AS v FROM Sales WHERE Quantity = 5 GROUP BY EmployeeKey

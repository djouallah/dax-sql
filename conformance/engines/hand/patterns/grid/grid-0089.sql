SELECT EmployeeKey, COUNT(DISTINCT CustomerKey) AS v FROM Sales WHERE "Order Number" = 361 GROUP BY EmployeeKey

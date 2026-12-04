SELECT EmployeeKey, COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY EmployeeKey HAVING SUM(Quantity) IS NOT NULL

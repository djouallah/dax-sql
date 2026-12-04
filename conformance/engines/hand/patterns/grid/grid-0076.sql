SELECT EmployeeKey, SUM(Quantity) AS a, COUNT(DISTINCT "Order Number") AS b FROM Sales GROUP BY EmployeeKey

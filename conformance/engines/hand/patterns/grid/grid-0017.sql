SELECT EmployeeKey, COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY EmployeeKey HAVING SUM(Quantity * "Net Price") IS NOT NULL

SELECT EmployeeKey, COUNT(*) AS v FROM Sales GROUP BY EmployeeKey HAVING COALESCE(SUM(Quantity * "Net Price"), 0) > 0

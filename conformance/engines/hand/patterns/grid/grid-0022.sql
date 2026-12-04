SELECT EmployeeKey, SUM(Quantity) * 2 AS a, COALESCE(SUM(Quantity), 0) + 1 AS b, COALESCE(SUM(Quantity), 0) AS c FROM Sales GROUP BY EmployeeKey

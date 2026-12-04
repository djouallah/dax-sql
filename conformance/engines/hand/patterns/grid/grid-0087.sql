SELECT EmployeeKey, SUM(Quantity * "Unit Cost") * 2 AS a, COALESCE(SUM(Quantity * "Unit Cost"), 0) + 1 AS b, COALESCE(SUM(Quantity * "Unit Cost"), 0) AS c FROM Sales GROUP BY EmployeeKey

SELECT EmployeeKey, COUNT(DISTINCT ProductKey) AS v FROM Sales WHERE "Unit Cost" >= 22.98 GROUP BY EmployeeKey

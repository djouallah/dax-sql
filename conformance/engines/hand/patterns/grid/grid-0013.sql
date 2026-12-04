SELECT EmployeeKey, SUM(Quantity) AS v FROM Sales WHERE "Net Price" = 42.55 AND "Unit Cost" IS NOT NULL GROUP BY EmployeeKey

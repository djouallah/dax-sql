SELECT "Line Number", SUM(Quantity * "Net Price") AS v FROM Sales WHERE EmployeeKey IS NOT NULL GROUP BY "Line Number"

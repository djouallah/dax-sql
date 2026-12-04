SELECT CurrencyCode, EmployeeKey, SUM(Quantity * "Unit Cost") AS v FROM Sales GROUP BY CurrencyCode, EmployeeKey

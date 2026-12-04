SELECT CurrencyCode, EmployeeKey, COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY CurrencyCode, EmployeeKey

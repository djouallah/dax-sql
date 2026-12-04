SELECT CurrencyCode, COUNT(DISTINCT "Order Number") AS v FROM Sales WHERE EmployeeKey IS NOT NULL GROUP BY CurrencyCode

SELECT CurrencyCode, (SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0)) AS v FROM Sales WHERE EmployeeKey >= 9 GROUP BY CurrencyCode

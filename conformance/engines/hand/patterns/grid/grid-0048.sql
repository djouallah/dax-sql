SELECT CurrencyCode, COUNT(DISTINCT ProductKey) AS v FROM Sales WHERE EmployeeKey IS NOT NULL OR "Net Price" BETWEEN 11.53 AND 44.74 GROUP BY CurrencyCode

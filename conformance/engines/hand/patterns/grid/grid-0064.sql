SELECT CurrencyCode, SUM(Quantity * "Unit Cost") AS v FROM Sales WHERE NOT (ProductKey = 17) OR ProductKey >= 38 GROUP BY CurrencyCode

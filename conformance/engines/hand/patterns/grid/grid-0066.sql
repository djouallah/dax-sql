SELECT CurrencyCode, SUM(Quantity) AS v FROM Sales GROUP BY CurrencyCode HAVING SUM(Quantity * "Unit Cost") IS NOT NULL

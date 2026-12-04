SELECT CurrencyCode, SUM(Quantity * "Net Price") AS v FROM Sales GROUP BY CurrencyCode ORDER BY v DESC NULLS LAST, CurrencyCode

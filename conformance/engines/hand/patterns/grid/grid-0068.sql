SELECT CurrencyCode, COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY CurrencyCode ORDER BY v DESC, CurrencyCode

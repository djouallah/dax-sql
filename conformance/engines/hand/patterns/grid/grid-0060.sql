SELECT CurrencyCode, SUM(Quantity * "Unit Cost") AS a, COUNT(DISTINCT "Order Number") AS b FROM Sales GROUP BY CurrencyCode

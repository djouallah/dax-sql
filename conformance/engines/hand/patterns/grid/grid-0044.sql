SELECT CurrencyCode, SUM(Quantity) AS a, COUNT(DISTINCT ProductKey) AS b FROM Sales GROUP BY CurrencyCode

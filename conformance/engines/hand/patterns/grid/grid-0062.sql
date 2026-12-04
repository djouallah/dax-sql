SELECT CurrencyCode, COUNT(DISTINCT CustomerKey) AS v FROM Sales WHERE ProductKey = 28 GROUP BY CurrencyCode

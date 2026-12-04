SELECT CurrencyCode, COUNT(DISTINCT CustomerKey) AS v FROM Sales GROUP BY CurrencyCode ORDER BY CurrencyCode

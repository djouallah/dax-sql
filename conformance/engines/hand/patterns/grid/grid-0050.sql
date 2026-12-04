SELECT CurrencyCode, SUM(Quantity) AS v FROM Sales GROUP BY CurrencyCode HAVING COUNT(DISTINCT CustomerKey) > 0

SELECT CurrencyCode, COUNT(DISTINCT CustomerKey) AS v FROM Sales WHERE Quantity IN (6, 4) AND Quantity >= 1 AND Quantity <= 2 GROUP BY CurrencyCode

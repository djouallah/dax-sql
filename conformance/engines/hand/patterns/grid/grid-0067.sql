SELECT CurrencyCode, SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0) AS v FROM Sales GROUP BY CurrencyCode ORDER BY CurrencyCode

SELECT CurrencyCode, SUM(Quantity * "Net Price") / NULLIF(COUNT(DISTINCT "Order Number"), 0) AS v FROM Sales GROUP BY CurrencyCode HAVING COALESCE(SUM(Quantity), 0) > 0

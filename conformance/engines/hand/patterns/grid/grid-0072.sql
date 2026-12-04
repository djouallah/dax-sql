SELECT CurrencyCode, CAST(COUNT(DISTINCT "Order Number") AS DOUBLE) / NULLIF(SUM(Quantity), 0) AS r FROM Sales GROUP BY CurrencyCode

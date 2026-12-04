SELECT CurrencyCode, CAST(SUM(Quantity) AS DOUBLE) / NULLIF(COUNT(DISTINCT ProductKey), 0) AS r FROM Sales GROUP BY CurrencyCode

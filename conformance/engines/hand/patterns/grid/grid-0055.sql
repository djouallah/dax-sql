SELECT CurrencyCode, COUNT(DISTINCT ProductKey) * 2 AS a, COUNT(DISTINCT ProductKey) + 1 AS b, COALESCE(COUNT(DISTINCT ProductKey), 0) AS c FROM Sales GROUP BY CurrencyCode

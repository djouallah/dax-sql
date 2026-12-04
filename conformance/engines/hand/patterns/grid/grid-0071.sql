SELECT CurrencyCode, COUNT(DISTINCT "Order Number") * 2 AS a, COALESCE(COUNT(DISTINCT "Order Number"), 0) + 1 AS b, COALESCE(COUNT(DISTINCT "Order Number"), 0) AS c FROM Sales GROUP BY CurrencyCode

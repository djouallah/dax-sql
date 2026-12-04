SELECT CurrencyCode, COUNT(DISTINCT "Order Number") AS v FROM Sales GROUP BY ROLLUP (CurrencyCode) ORDER BY CurrencyCode IS NULL, CurrencyCode

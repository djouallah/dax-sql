SELECT CurrencyCode, SUM(Quantity) AS v FROM Sales GROUP BY ROLLUP (CurrencyCode) ORDER BY CurrencyCode IS NULL, CurrencyCode

SELECT o.Currency, f.CurrencyCode, NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f LEFT JOIN Currency AS o ON f.CurrencyCode = o.CurrencyCode GROUP BY o.Currency, f.CurrencyCode

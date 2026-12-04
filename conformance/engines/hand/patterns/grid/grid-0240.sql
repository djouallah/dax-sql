SELECT o.Currency, NULLIF(COUNT(DISTINCT f."Order Number"), 0) AS v FROM Sales AS f JOIN Currency AS o ON f.CurrencyCode = o.CurrencyCode WHERE f.Quantity < 6 GROUP BY o.Currency

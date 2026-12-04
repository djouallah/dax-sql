SELECT o.Currency, NULLIF(COUNT(*), 0) AS v FROM Sales AS f JOIN Currency AS o ON f.CurrencyCode = o.CurrencyCode WHERE o.Currency IS NOT NULL GROUP BY o.Currency
